// The document store (IKI-32): JSON documents kept by container and id, read and written one at a time. A document
// carries a tag that changes on every write, so that a writer can say "replace it only if it is still the one I
// read" (IKI-32-R4), and a time-to-live that restarts on every write (IKI-32-R6).
//
// Two stores are here, chosen by configuration (IKI-32-R9): one in memory, for tests, and one in files, so that a
// game on one machine outlives a restart of the server. The Cosmos DB store is added with the Azure slice; it is
// one more class behind the same interface.
using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Ikigai.Application;

namespace Ikigai.Infrastructure;

/// <summary>A document as it was read: its JSON and the tag to present when replacing it.</summary>
public sealed record StoredDocument(string Json, string Tag);

public interface IDocumentStore
{
    /// <summary>The document, or null when there is none or its time has run out. A point read (IKI-32-R3).</summary>
    Task<StoredDocument?> Read(string container, string id);

    /// <summary>Stores a new document. Gives its tag, or null when one with that id is already there.</summary>
    Task<string?> Create(string container, string id, string json, TimeSpan timeToLive);

    /// <summary>Replaces a document if its tag is still the one given. Gives the new tag, or null when someone else wrote first (IKI-32-R4).</summary>
    Task<string?> Replace(string container, string id, string json, string tag, TimeSpan timeToLive);

    /// <summary>Stores a document whatever was there before.</summary>
    Task Upsert(string container, string id, string json, TimeSpan timeToLive);

    Task Delete(string container, string id);

    /// <summary>The ids in a container. Used once, when the server starts, to find the rooms it must watch.</summary>
    Task<IReadOnlyList<string>> Ids(string container);
}

/// <summary>Keeps documents in memory. Everything is lost when the server stops.</summary>
public sealed class MemoryDocumentStore(IClock clock) : IDocumentStore
{
    private readonly ConcurrentDictionary<(string Container, string Id), (string Json, long Tag, DateTimeOffset Expires)> _documents = new();
    private readonly Lock _gate = new();
    private long _lastTag;

    public Task<StoredDocument?> Read(string container, string id) => Task.FromResult(Live(container, id) is { } found ? new StoredDocument(found.Json, Text(found.Tag)) : null);

    public Task<string?> Create(string container, string id, string json, TimeSpan timeToLive)
    {
        lock (_gate) return Task.FromResult(Live(container, id) is null ? Put(container, id, json, timeToLive) : null);
    }

    public Task<string?> Replace(string container, string id, string json, string tag, TimeSpan timeToLive)
    {
        lock (_gate) return Task.FromResult(Live(container, id) is { } found && Text(found.Tag) == tag ? Put(container, id, json, timeToLive) : null);
    }

    public Task Upsert(string container, string id, string json, TimeSpan timeToLive)
    {
        lock (_gate) Put(container, id, json, timeToLive);
        return Task.CompletedTask;
    }

    public Task Delete(string container, string id)
    {
        _documents.TryRemove((container, id), out _);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<string>> Ids(string container) =>
        Task.FromResult<IReadOnlyList<string>>(_documents.Keys.Where(k => k.Container == container).Select(k => k.Id).ToList());

    private (string Json, long Tag, DateTimeOffset Expires)? Live(string container, string id)
    {
        if (!_documents.TryGetValue((container, id), out var found)) return null;
        if (found.Expires > clock.Now) return found;
        _documents.TryRemove((container, id), out _);
        return null;
    }

    private string Put(string container, string id, string json, TimeSpan timeToLive)
    {
        var tag = ++_lastTag;
        _documents[(container, id)] = (json, tag, clock.Now + timeToLive);
        return Text(tag);
    }

    private static string Text(long tag) => tag.ToString(System.Globalization.CultureInfo.InvariantCulture);
}

/// <summary>
/// Keeps each document as a file under one folder, so that it is still there after the server restarts. It is for
/// one server on one machine: a lock in this process stands in for the store's own check of the tag.
/// </summary>
public sealed partial class FileDocumentStore : IDocumentStore
{
    private readonly string _root;
    private readonly IClock _clock;
    private readonly Lock _gate = new();

    public FileDocumentStore(string root, IClock clock)
    {
        _root = Path.GetFullPath(root);
        _clock = clock;
        Directory.CreateDirectory(_root);
    }

    public Task<StoredDocument?> Read(string container, string id)
    {
        lock (_gate) return Task.FromResult(Live(container, id) is { } found ? new StoredDocument(found.Json, found.Tag) : null);
    }

    public Task<string?> Create(string container, string id, string json, TimeSpan timeToLive)
    {
        lock (_gate) return Task.FromResult(Live(container, id) is null ? Put(container, id, json, timeToLive) : null);
    }

    public Task<string?> Replace(string container, string id, string json, string tag, TimeSpan timeToLive)
    {
        lock (_gate) return Task.FromResult(Live(container, id) is { } found && found.Tag == tag ? Put(container, id, json, timeToLive) : null);
    }

    public Task Upsert(string container, string id, string json, TimeSpan timeToLive)
    {
        lock (_gate) Put(container, id, json, timeToLive);
        return Task.CompletedTask;
    }

    public Task Delete(string container, string id)
    {
        lock (_gate) File.Delete(PathOf(container, id));
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<string>> Ids(string container)
    {
        var folder = Path.Combine(_root, Safe(container));
        IReadOnlyList<string> ids = Directory.Exists(folder) ? Directory.GetFiles(folder, "*.json").Select(f => Path.GetFileNameWithoutExtension(f)!).ToList() : [];
        return Task.FromResult(ids);
    }

    private (string Json, string Tag)? Live(string container, string id)
    {
        var path = PathOf(container, id);
        if (!File.Exists(path)) return null;
        try
        {
            var file = JsonNode.Parse(File.ReadAllText(path))!;
            if (file["expiresUtc"]!.GetValue<DateTimeOffset>() > _clock.Now) return (file["document"]!.ToJsonString(), file["tag"]!.GetValue<string>());
        }
        catch (Exception problem) when (problem is JsonException or NullReferenceException or InvalidOperationException or FormatException)
        {
            // A file that cannot be read is the same as no document.
        }
        File.Delete(path);
        return null;
    }

    private string Put(string container, string id, string json, TimeSpan timeToLive)
    {
        var path = PathOf(container, id);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var tag = Guid.NewGuid().ToString("N");
        var file = new JsonObject { ["tag"] = tag, ["expiresUtc"] = _clock.Now + timeToLive, ["document"] = JsonNode.Parse(json) };
        // Written beside the document and then moved over it, so that a crash never leaves half a file.
        var draft = path + ".tmp";
        File.WriteAllText(draft, file.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
        File.Move(draft, path, overwrite: true);
        return tag;
    }

    private string PathOf(string container, string id) => Path.Combine(_root, Safe(container), Safe(id) + ".json");

    /// <summary>Ids and container names become file names, so only plain characters are let through.</summary>
    private static string Safe(string name) => PlainName().IsMatch(name) ? name : throw new ArgumentException("That name cannot be stored.", nameof(name));

    [GeneratedRegex("^[A-Za-z0-9_-]{1,64}$")]
    private static partial Regex PlainName();
}
