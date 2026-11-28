// The repositories of the three aggregates, each kept as one JSON document (IKI-32-R3, IKI-32-R8). Every document
// carries a schemaVersion, and an older one is upgraded when it is read (IKI-32-R7).
using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Reflection;
using Ikigai.Domain.Shared;

namespace Ikigai.Infrastructure;

/// <summary>The containers and how long a document lives after its last write (IKI-32-R2).</summary>
public static class Containers
{
    public const string Players = "players";
    public const string SoloGames = "soloGames";
    public const string Rooms = "rooms";

    /// <summary>Holds one document: the keys that sign player tokens (IKI-33-R8).</summary>
    public const string Keys = "keys";

    public static readonly TimeSpan PlayerLife = TimeSpan.FromDays(180);
    public static readonly TimeSpan SoloGameLife = TimeSpan.FromDays(180);

    /// <summary>A room is deleted 24 hours after its last activity (IKI-24-R11).</summary>
    public static readonly TimeSpan RoomLife = TimeSpan.FromHours(24);

    /// <summary>For a document that is never to run out. In the document itself this is a `ttl` of -1.</summary>
    public static readonly TimeSpan Forever = TimeSpan.FromDays(365_000);
}

/// <summary>Turns a room into its document and back.</summary>
public static class RoomDocument
{
    public const int SchemaVersion = 1;

    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    public static string Write(Room room)
    {
        var state = room.ToState();
        var document = JsonSerializer.SerializeToNode(state, Options)!.AsObject();
        document.Remove("code");
        document.Remove("deadline");
        return new JsonObject
        {
            ["id"] = state.Code, ["roomCode"] = state.Code, ["schemaVersion"] = SchemaVersion, ["deadlineUtc"] = state.Deadline,
            ["ttl"] = (int)Containers.RoomLife.TotalSeconds, ["room"] = document,
        }.ToJsonString();
    }

    /// <summary>A room in a match goes on under the rule set it was started under, found in `ruleSets` (IKI-50-R7).</summary>
    public static Room Read(string json, IRuleSets? ruleSets = null)
    {
        var document = Upgrade(JsonNode.Parse(json)!.AsObject());
        var room = document["room"]!.AsObject();
        room["code"] = document["roomCode"]!.GetValue<string>();
        room["deadline"] = document["deadlineUtc"]?.DeepClone();
        return Room.Restore(room.Deserialize<RoomState>(Options)!, ruleSets);
    }

    /// <summary>Brings a document written by an older server up to the shape this one reads (IKI-32-R7).</summary>
    private static JsonObject Upgrade(JsonObject document)
    {
        var version = document["schemaVersion"]?.GetValue<int>() ?? 0;
        // Version 1 is the first shape. A later shape adds its step here: read the old properties, write the new ones.
        return version == SchemaVersion ? document : throw new NotSupportedException($"A room document of schema version {version} cannot be read.");
    }
}

/// <summary>
/// Keeps rooms in the document store. A room is saved only if nobody else has saved it since it was loaded
/// (IKI-32-R4). The repository also remembers when each room it has seen next needs looking at, so that the
/// deadline service need not search the store; that memory is rebuilt as rooms are loaded (IKI-15-R9).
/// </summary>
public sealed class DocumentRoomRepository(IDocumentStore store, IRuleSets? ruleSets = null) : IRoomRepository
{
    private readonly ConditionalWeakTable<Room, string> _tags = [];
    private readonly ConcurrentDictionary<string, DateTimeOffset> _due = new();

    public async Task<Room?> Get(RoomCode code)
    {
        var found = await store.Read(Containers.Rooms, code.Value);
        if (found is null)
        {
            _due.TryRemove(code.Value, out _);
            return null;
        }
        var room = RoomDocument.Read(found.Json, ruleSets);
        Remember(room, found.Tag);
        return room;
    }

    /// <summary>False when a live room already has that code (IKI-17-R1).</summary>
    public async Task<bool> Add(Room room)
    {
        var tag = await store.Create(Containers.Rooms, room.Code.Value, RoomDocument.Write(room), Containers.RoomLife);
        if (tag is null) return false;
        Remember(room, tag);
        return true;
    }

    public async Task Save(Room room, int expectedVersion)
    {
        if (!_tags.TryGetValue(room, out var loaded)) throw new InvalidOperationException("A room is saved by the repository that loaded it.");
        var tag = await store.Replace(Containers.Rooms, room.Code.Value, RoomDocument.Write(room), loaded, Containers.RoomLife)
            ?? throw new RoomChangedElsewhereException();
        Remember(room, tag);
    }

    public async Task Remove(RoomCode code)
    {
        _due.TryRemove(code.Value, out _);
        await store.Delete(Containers.Rooms, code.Value);
    }

    public Task<IReadOnlyList<RoomCode>> FindDue(DateTimeOffset now) => Task.FromResult<IReadOnlyList<RoomCode>>(
        _due.Where(entry => entry.Value <= now).Select(entry => RoomCode.TryCreate(entry.Key, out var code) ? code : default).Where(code => code.Value is not null).ToList());

    /// <summary>The codes of every stored room. Asked once, when the server starts.</summary>
    public async Task<IReadOnlyList<RoomCode>> All() =>
        (await store.Ids(Containers.Rooms)).Select(id => RoomCode.TryCreate(id, out var code) ? code : default).Where(code => code.Value is not null).ToList();

    private void Remember(Room room, string tag)
    {
        _tags.AddOrUpdate(room, tag);
        if (room.NextDue is { } due) _due[room.Code.Value] = due;
        else _due.TryRemove(room.Code.Value, out _);
    }
}

/// <summary>Keeps anonymous players: an identifier and two times, and nothing else (IKI-33-R6).</summary>
public sealed class DocumentPlayerRepository(IDocumentStore store) : IPlayerRepository
{
    public async Task<Player?> Get(PlayerId id)
    {
        if (await store.Read(Containers.Players, id.Value) is not { } found) return null;
        var document = JsonNode.Parse(found.Json)!;
        var player = new Player(id, document["createdUtc"]!.GetValue<DateTimeOffset>());
        player.Seen(document["lastSeenUtc"]!.GetValue<DateTimeOffset>());
        return player;
    }

    public Task Save(Player player) => store.Upsert(Containers.Players, player.Id.Value, new JsonObject
    {
        ["id"] = player.Id.Value, ["schemaVersion"] = 1, ["createdUtc"] = player.CreatedAt, ["lastSeenUtc"] = player.LastSeenAt,
        ["ttl"] = (int)Containers.PlayerLife.TotalSeconds,
    }.ToJsonString(), Containers.PlayerLife);
}

/// <summary>Keeps one saved solo game for each player. It expires 180 days after its last save (IKI-11-R10).</summary>
public sealed class DocumentSoloGameRepository(IDocumentStore store) : ISoloGameRepository
{
    public async Task<SavedSoloGame?> Get(PlayerId owner)
    {
        if (await store.Read(Containers.SoloGames, owner.Value) is not { } found) return null;
        var document = JsonNode.Parse(found.Json)!;
        return new SavedSoloGame(owner, document["game"]!.ToJsonString(), document["savedUtc"]!.GetValue<DateTimeOffset>());
    }

    public Task Save(SavedSoloGame game) => store.Upsert(Containers.SoloGames, game.Owner.Value, new JsonObject
    {
        ["id"] = game.Owner.Value, ["playerId"] = game.Owner.Value, ["schemaVersion"] = 1, ["savedUtc"] = game.SavedAt,
        ["game"] = JsonNode.Parse(game.Game), ["ttl"] = (int)Containers.SoloGameLife.TotalSeconds,
    }.ToJsonString(), Containers.SoloGameLife);

    public Task Remove(PlayerId owner) => store.Delete(Containers.SoloGames, owner.Value);
}

public sealed class SystemClock : IClock
{
    public DateTimeOffset Now => DateTimeOffset.UtcNow;
}

public sealed class SystemRandom : IRandomSource
{
    public double Next() => Random.Shared.NextDouble();
}

/// <summary>
/// The key that signs tokens on one machine. It is made once and kept in the data folder, outside source control
/// (IKI-33-R8), so that a player is still known after the server restarts.
/// </summary>
public static class LocalSigningKey
{
    public static string Ensure(string folder)
    {
        Directory.CreateDirectory(folder);
        var path = Path.Combine(folder, "signing-key.txt");
        if (File.Exists(path) && File.ReadAllText(path).Trim() is { Length: >= 32 } kept) return kept;
        var made = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(48));
        File.WriteAllText(path, made);
        return made;
    }
}
