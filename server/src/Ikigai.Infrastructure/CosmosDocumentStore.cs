// The document store in Azure Cosmos DB for NoSQL (IKI-32). Every call but one is a point operation by id and
// partition key (IKI-32-R3); the one query lists the room codes when the server starts. The server signs in with
// its managed identity, so no key or connection string is kept anywhere (IKI-31-R4).
using System.Net;
using System.Text;
using Azure.Identity;
using Ikigai.Application;
using Microsoft.Azure.Cosmos;

namespace Ikigai.Infrastructure;

/// <summary>
/// Adds up what the store charged while one command was handled, in request units, so that the command's record
/// can say it (IKI-27-R8). The count belongs to the flow of calls that began it.
/// </summary>
public static class StoreUsage
{
    public sealed class Count
    {
        public double RequestUnits { get; internal set; }
    }

    private static readonly AsyncLocal<Count?> Current = new();

    /// <summary>Starts a count for the calls made from here on.</summary>
    public static Count Begin() => Current.Value = new Count();

    public static void Add(double requestUnits)
    {
        if (Current.Value is { } count) count.RequestUnits += requestUnits;
    }
}

/// <summary>
/// Keeps documents in Cosmos DB. In every container the partition key has the same value as the id (IKI-32-R2).
/// A document's own `ttl` property says how long it lives after its last write (IKI-32-R6), so the time-to-live
/// given to a call is not sent separately. The document's entity tag is the tag (IKI-32-R4).
/// </summary>
public sealed class CosmosDocumentStore(Database database) : IDocumentStore
{
    /// <summary>
    /// Connects to an account by its address. With no key, the server's Azure identity is used: the managed identity
    /// in Azure, or whoever is signed in on a developer's machine. A key is for the local emulator only.
    /// </summary>
    public static CosmosDocumentStore Connect(string endpoint, string database, string? emulatorKey = null)
    {
        var options = new CosmosClientOptions
        {
            ApplicationName = "ikigai",
            RequestTimeout = TimeSpan.FromSeconds(10),
            MaxRetryAttemptsOnRateLimitedRequests = 3,
            MaxRetryWaitTimeOnRateLimitedRequests = TimeSpan.FromSeconds(5),
        };
        if (string.IsNullOrEmpty(emulatorKey)) return new CosmosDocumentStore(new CosmosClient(endpoint, new DefaultAzureCredential(), options).GetDatabase(database));
        // The emulator is reached through its gateway.
        options.ConnectionMode = ConnectionMode.Gateway;
        options.LimitToEndpoint = true;
        return new CosmosDocumentStore(new CosmosClient(endpoint, emulatorKey, options).GetDatabase(database));
    }

    /// <summary>
    /// Makes the database and its containers where they do not exist. For tests against the emulator or a test
    /// account only: in Azure the templates make them (IKI-31-R1), and the server's identity may not.
    /// </summary>
    public async Task CreateContainersForTests()
    {
        await database.Client.CreateDatabaseIfNotExistsAsync(database.Id);
        foreach (var (name, key) in new[] { (Containers.Players, "/id"), (Containers.SoloGames, "/playerId"), (Containers.Rooms, "/roomCode"), (Containers.Keys, "/id") })
            await database.CreateContainerIfNotExistsAsync(new ContainerProperties(name, key) { DefaultTimeToLive = -1 });
    }

    public async Task<StoredDocument?> Read(string container, string id)
    {
        using var response = await Reach(c => c.ReadItemStreamAsync(id, new PartitionKey(id)), container);
        if (response.StatusCode == HttpStatusCode.NotFound) return null;
        Expect(response, HttpStatusCode.OK);
        using var reader = new StreamReader(response.Content, Encoding.UTF8);
        return new StoredDocument(await reader.ReadToEndAsync(), response.Headers.ETag);
    }

    public async Task<string?> Create(string container, string id, string json, TimeSpan timeToLive)
    {
        using var body = Body(json);
        using var response = await Reach(c => c.CreateItemStreamAsync(body, new PartitionKey(id), Quiet), container);
        if (response.StatusCode == HttpStatusCode.Conflict) return null;
        Expect(response, HttpStatusCode.Created);
        return response.Headers.ETag;
    }

    public async Task<string?> Replace(string container, string id, string json, string tag, TimeSpan timeToLive)
    {
        using var body = Body(json);
        var options = new ItemRequestOptions { IfMatchEtag = tag, EnableContentResponseOnWrite = false };
        using var response = await Reach(c => c.ReplaceItemStreamAsync(body, id, new PartitionKey(id), options), container);
        // Someone else wrote first, or the document has run out.
        if (response.StatusCode is HttpStatusCode.PreconditionFailed or HttpStatusCode.NotFound) return null;
        Expect(response, HttpStatusCode.OK);
        return response.Headers.ETag;
    }

    public async Task Upsert(string container, string id, string json, TimeSpan timeToLive)
    {
        using var body = Body(json);
        using var response = await Reach(c => c.UpsertItemStreamAsync(body, new PartitionKey(id), Quiet), container);
        Expect(response, HttpStatusCode.OK, HttpStatusCode.Created);
    }

    public async Task Delete(string container, string id)
    {
        using var response = await Reach(c => c.DeleteItemStreamAsync(id, new PartitionKey(id), Quiet), container);
        if (response.StatusCode != HttpStatusCode.NotFound) Expect(response, HttpStatusCode.NoContent);
    }

    public async Task<IReadOnlyList<string>> Ids(string container)
    {
        var ids = new List<string>();
        try
        {
            using var pages = database.GetContainer(container).GetItemQueryIterator<string>("SELECT VALUE c.id FROM c");
            while (pages.HasMoreResults)
            {
                var page = await pages.ReadNextAsync();
                StoreUsage.Add(page.RequestCharge);
                ids.AddRange(page);
            }
        }
        catch (Exception problem) when (IsOutage(problem))
        {
            throw new StoreUnavailableException(problem);
        }
        return ids;
    }

    /// <summary>The written document is not sent back: only its tag is needed.</summary>
    private static readonly ItemRequestOptions Quiet = new() { EnableContentResponseOnWrite = false };

    private static MemoryStream Body(string json) => new(Encoding.UTF8.GetBytes(json));

    private async Task<ResponseMessage> Reach(Func<Container, Task<ResponseMessage>> call, string container)
    {
        ResponseMessage response;
        try
        {
            response = await call(database.GetContainer(container));
        }
        catch (Exception problem) when (IsOutage(problem))
        {
            throw new StoreUnavailableException(problem);
        }
        StoreUsage.Add(response.Headers.RequestCharge);
        if (response.StatusCode is HttpStatusCode.ServiceUnavailable or HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests
            or HttpStatusCode.InternalServerError or HttpStatusCode.Gone)
        {
            response.Dispose();
            throw new StoreUnavailableException();
        }
        return response;
    }

    /// <summary>A call that failed because the store or the sign-in could not be reached, and not because of what was asked.</summary>
    private static bool IsOutage(Exception problem) => problem switch
    {
        CosmosException cosmos => cosmos.StatusCode is HttpStatusCode.ServiceUnavailable or HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests
            or HttpStatusCode.InternalServerError or HttpStatusCode.Gone,
        HttpRequestException or TimeoutException or OperationCanceledException or IOException => true,
        Azure.RequestFailedException or AuthenticationFailedException => true,
        _ => false,
    };

    /// <summary>Any other answer means the server asked for something it should not. Only the status is said: never a document.</summary>
    private static void Expect(ResponseMessage response, params HttpStatusCode[] expected)
    {
        if (!expected.Contains(response.StatusCode)) throw new InvalidOperationException($"The store answered {(int)response.StatusCode} to a call that expects {(int)expected[0]}.");
    }
}

/// <summary>
/// The keys that sign tokens, kept as one document in the store, so that every start of the server and every
/// instance uses the same ones and no person ever handles them (IKI-33-R8). The server makes the first key itself.
/// A key is replaced by raising the generation number in the server's settings: the new key signs from then on,
/// and the old one is kept for 7 days and then dropped.
/// </summary>
public static class StoredSigningKeys
{
    public const string DocumentId = "token-signing";

    public static async Task<IReadOnlyList<SigningKey>> Ensure(IDocumentStore store, IClock clock, int generation = 1)
    {
        for (var attempt = 0; attempt < 5; attempt++)
        {
            var found = await store.Read(Containers.Keys, DocumentId);
            if (found is null)
            {
                List<SigningKey> made = [New(clock)];
                // Another instance may be making the first key at the same moment: only one of them is stored.
                if (await store.Create(Containers.Keys, DocumentId, Write(made, Math.Max(generation, 1)), Containers.Forever) is not null) return made;
                continue;
            }

            var document = System.Text.Json.Nodes.JsonNode.Parse(found.Json)!;
            var stored = document["generation"]!.GetValue<int>();
            var keys = document["keys"]!.AsArray().Select(k => new SigningKey(
                k!["key"]!.GetValue<string>(), k["createdUtc"]!.GetValue<DateTimeOffset>(), k["retiredUtc"]?.GetValue<DateTimeOffset>())).ToList();
            var before = keys.Count;
            keys.RemoveAll(k => k.RetiredAt is { } retired && clock.Now >= retired + TokenService.KeepRetiredKeyFor);
            var changed = keys.Count != before;
            if (stored < generation)
            {
                keys = [New(clock), .. keys.Select(k => k.RetiredAt is null ? k with { RetiredAt = clock.Now } : k)];
                stored = generation;
                changed = true;
            }
            if (!changed) return keys;
            if (await store.Replace(Containers.Keys, DocumentId, Write(keys, stored), found.Tag, Containers.Forever) is not null) return keys;
        }
        throw new StoreUnavailableException();
    }

    private static SigningKey New(IClock clock) => new(Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(48)), clock.Now, null);

    private static string Write(IEnumerable<SigningKey> keys, int generation) => new System.Text.Json.Nodes.JsonObject
    {
        ["id"] = DocumentId, ["schemaVersion"] = 1, ["generation"] = generation, ["ttl"] = -1,
        ["keys"] = new System.Text.Json.Nodes.JsonArray([.. keys.Select(k => new System.Text.Json.Nodes.JsonObject
        {
            ["key"] = k.Key, ["createdUtc"] = k.CreatedAt, ["retiredUtc"] = k.RetiredAt,
        })]),
    }.ToJsonString();
}
