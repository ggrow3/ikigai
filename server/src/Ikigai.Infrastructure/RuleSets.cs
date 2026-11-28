// Where the server gets its rule sets (IKI-50). Only a document the validator has passed is loaded.
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Ikigai.Domain.Matches;

namespace Ikigai.Infrastructure;

/// <summary>
/// The rule sets this server may use: the published documents built into it, and those in a folder if one is named.
/// A document is loaded only if it carries the stamp the publishing step writes once the Z3 validator has passed
/// every stage, and only if that stamp belongs to the values in the document (IKI-50-R5). A document that is
/// refused changes nothing: the server keeps the rule sets it already has. Z3 itself never runs here (IKI-47-R21).
/// </summary>
public sealed class ValidatedRuleSetProvider : IRuleSets
{
    private readonly string? _folder;
    private readonly object _gate = new();
    private Dictionary<(string Id, int Version), (IRuleSet Set, string Hash)> _sets = [];
    private IRuleSet? _current;
    private List<(string Document, string Reason)> _refused = [];

    /// <summary>`folder` may hold more published documents, for a rule set added without building the server again.</summary>
    public ValidatedRuleSetProvider(string? folder = null)
    {
        _folder = string.IsNullOrWhiteSpace(folder) ? null : folder;
        Refresh();
        if (_current is null) throw new RuleSetInvalidException("No standard rule set has passed validation, so no match can be played. " + string.Join(" ", Refused.Select(r => $"{r.Document}: {r.Reason}")));
    }

    /// <summary>The newest standard rule set that has passed. A match that starts now is played under it.</summary>
    public IRuleSet Current => _current!;

    public IRuleSet? Find(string id, int version) => _sets.TryGetValue((id, version), out var found) ? found.Set : null;

    /// <summary>Every rule set that has passed, by id and then version.</summary>
    public IReadOnlyList<IRuleSet> Sets => _sets.Values.Select(s => s.Set).OrderBy(s => s.Id, StringComparer.Ordinal).ThenBy(s => s.Version).ToList();

    /// <summary>The documents that were refused when the rule sets were last read, and why.</summary>
    public IReadOnlyList<(string Document, string Reason)> Refused => _refused;

    /// <summary>
    /// Reads the documents again. One that has passed is added; one that is refused is left out and named in
    /// Refused. A rule set already loaded is never taken away or changed (IKI-50-R3, IKI-50-R5).
    /// </summary>
    public void Refresh()
    {
        lock (_gate)
        {
            var sets = new Dictionary<(string, int), (IRuleSet Set, string Hash)>(_sets);
            var refused = new List<(string, string)>();
            var documents = ShippedRules.Documents.Select(d => (Name: d.Key, Text: d.Value)).ToList();
            if (_folder is not null && Directory.Exists(_folder))
                documents.AddRange(Directory.GetFiles(_folder, "*.json").Order(StringComparer.Ordinal).Select(file => (Path.GetFileName(file), File.ReadAllText(file))));
            foreach (var (name, text) in documents)
            {
                try
                {
                    var (set, hash) = Accept(text);
                    if (sets.TryGetValue((set.Id, set.Version), out var known) && known.Hash != hash)
                        throw new RuleSetInvalidException($"Rule set {set.Id} version {set.Version} is already loaded with other values. A changed rule set needs a new version.");
                    sets[(set.Id, set.Version)] = (known.Set ?? set, hash);
                }
                catch (RuleSetInvalidException wrong)
                {
                    refused.Add((name, wrong.Message));
                }
            }
            _refused = refused;
            _sets = sets;
            _current = sets.Values.Select(s => s.Set).Where(s => s.Id == ShippedRules.StandardId).OrderByDescending(s => s.Version).FirstOrDefault() ?? _current;
        }
    }

    /// <summary>Reads one document and checks its stamp. Throws RuleSetInvalidException, saying why, when it may not be loaded.</summary>
    public static (RuleSet Set, string Hash) Accept(string json)
    {
        JsonNode? document;
        try
        {
            document = JsonNode.Parse(json);
        }
        catch (JsonException wrong)
        {
            throw new RuleSetInvalidException($"The rule set document cannot be read: {wrong.Message}");
        }
        // The values are read first, so that a document that is not a rule set is refused for that reason.
        var set = RuleSet.Read(json);
        var stamp = document?["validation"] as JsonObject ?? throw new RuleSetInvalidException("The rule set has not been validated: it carries no stamp.");
        if (stamp["passed"] is not JsonValue passed || passed.GetValueKind() != JsonValueKind.True)
            throw new RuleSetInvalidException("The rule set did not pass the validator.");
        var baseHash = Word(stamp["baseHash"]);
        if (baseHash.Length != 64 || !baseHash.All(Uri.IsHexDigit)) throw new RuleSetInvalidException("The rule set's stamp names no base hash.");
        var hash = RulesHash(document!);
        if (Word(stamp["rulesHash"]) != hash) throw new RuleSetInvalidException("The rule set's values are not the ones the validator passed: they were changed after it was stamped.");
        return (set, hash);
    }

    /// <summary>SHA-256 over the id, the version and the rules, written as JSON with no spaces: what the publishing step stamps.</summary>
    public static string RulesHash(JsonNode document)
    {
        var stamped = new JsonObject { ["id"] = document["id"]?.DeepClone(), ["version"] = document["version"]?.DeepClone(), ["rules"] = document["rules"]?.DeepClone() };
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(stamped.ToJsonString())));
    }

    private static string Word(JsonNode? node) => node is JsonValue value && value.GetValueKind() == JsonValueKind.String ? value.GetValue<string>() : "";
}
