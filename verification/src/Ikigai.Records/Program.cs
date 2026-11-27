// Writes spec/requirements.yaml: the drafted logic in spec/logic.yaml plus each sentence copied from its ticket.
//
//   dotnet Ikigai.Records.dll [--specs <ticket folder>] [--logic <logic.yaml>] [--out <requirements.yaml>]
//
// Run it after changing logic.yaml, or after rewording a formalised sentence in a ticket.
// A record keeps its status (for example approved) while its ticket sentence and its logic are both unchanged.
// If either changes, the record goes back to draft and needs approval again (IKI-48).
using System.Text;
using System.Text.RegularExpressions;
using YamlDotNet.Core;
using YamlDotNet.Serialization;

namespace Ikigai.Records;

public static class Program
{
    public static int Main(string[] args)
    {
        var options = new Dictionary<string, string>();
        for (var i = 0; i < args.Length; i += 2)
        {
            if (i + 1 >= args.Length || !new[] { "--specs", "--logic", "--out" }.Contains(args[i]))
            {
                Console.WriteLine("usage: Ikigai.Records [--specs <ticket folder>] [--logic <logic.yaml>] [--out <requirements.yaml>]");
                return 2;
            }
            options[args[i]] = args[i + 1];
        }
        var specs = options.GetValueOrDefault("--specs", Path.GetFullPath(Path.Combine(Root, "..", "specs")));
        var logicFile = options.GetValueOrDefault("--logic", Path.Combine(Root, "spec", "logic.yaml"));
        var outFile = options.GetValueOrDefault("--out", Path.Combine(Root, "spec", "requirements.yaml"));

        if (!Directory.Exists(specs)) return Fail([$"the ticket folder {specs} does not exist"]);
        if (!File.Exists(logicFile)) return Fail([$"the logic file {logicFile} does not exist"]);

        var (logic, problems) = Logic.Parse(File.ReadAllText(logicFile));
        if (problems.Count > 0) return Fail(problems);
        var old = File.Exists(outFile) ? File.ReadAllText(outFile) : null;
        var result = Generator.Generate(logic, Tickets.Sentences(specs), old);
        if (result.Problems.Count > 0) return Fail(result.Problems);

        File.WriteAllText(outFile, result.Yaml, new UTF8Encoding(false));
        Console.WriteLine($"{logic.Count} records written; {result.Kept} kept a status other than draft");
        return 0;
    }

    static int Fail(IReadOnlyCollection<string> problems)
    {
        Console.WriteLine("records: nothing was written");
        foreach (var p in problems) Console.WriteLine("  " + p);
        return 1;
    }

    // This program runs from <root>/src/Ikigai.Records/bin/<configuration>/<framework>/
    static string Root => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));
}

/// <summary>The drafted logic of one requirement, as a person wrote it in logic.yaml.</summary>
public sealed record Logic(string Id, string Pattern, string? When, string? Condition, string Response, string? NotFormalised)
{
    static readonly string[] Patterns = ["ubiquitous", "event", "state", "optional", "unwanted"];
    static readonly string[] Keys = ["id", "pattern", "when", "condition", "response", "not_formalised"];

    /// <summary>Reads logic.yaml. Returns the entries, or the problems that stop it being used.</summary>
    public static (List<Logic> Entries, List<string> Problems) Parse(string yaml)
    {
        var entries = new List<Logic>();
        var problems = new List<string>();
        List<Dictionary<string, string>>? raw;
        try { raw = new DeserializerBuilder().Build().Deserialize<List<Dictionary<string, string>>>(yaml); }
        catch (YamlException e)
        {
            problems.Add($"logic.yaml cannot be read: line {e.Start.Line}: {e.InnerException?.Message ?? e.Message}");
            return (entries, problems);
        }
        var seen = new HashSet<string>();
        foreach (var (item, index) in (raw ?? []).Select((x, i) => (x, i + 1)))
        {
            var id = Text(item, "id");
            var name = id ?? $"entry {index}";
            if (id is null) problems.Add($"{name}: has no id");
            else if (!seen.Add(id)) problems.Add($"{name}: appears more than once");
            var pattern = Text(item, "pattern");
            if (pattern is null) problems.Add($"{name}: has no pattern");
            else if (!Patterns.Contains(pattern)) problems.Add($"{name}: pattern \"{pattern}\" is not one of {string.Join(", ", Patterns)}");
            var response = Text(item, "response");
            if (response is null) problems.Add($"{name}: has no response");
            foreach (var key in item.Keys.Where(k => !Keys.Contains(k))) problems.Add($"{name}: \"{key}\" is not a known field");
            if (id is not null && pattern is not null && response is not null)
                entries.Add(new Logic(id, pattern, Text(item, "when"), Text(item, "condition"), response, Text(item, "not_formalised")));
        }
        return (entries, problems);
    }

    static string? Text(Dictionary<string, string> item, string key) => item.TryGetValue(key, out var v) && !string.IsNullOrWhiteSpace(v) ? v : null;
}

/// <summary>Reads the requirement sentences out of the ticket files.</summary>
public static class Tickets
{
    static readonly Regex Line = new(@"^- \*\*([A-Z][A-Z0-9]*-\d+-R\d+)\*\* \(([^)]+)\) (.*)$");

    /// <summary>Every requirement sentence in the folder's .md files, by requirement id.</summary>
    public static Dictionary<string, string> Sentences(string folder)
    {
        var found = new Dictionary<string, string>();
        foreach (var file in Directory.GetFiles(folder, "*.md").Order(StringComparer.Ordinal))
            foreach (var line in File.ReadAllLines(file))
                if (Line.Match(line.TrimEnd('\r', '\n')) is { Success: true } m)
                    found[m.Groups[1].Value] = m.Groups[3].Value.Trim();
        return found;
    }
}

/// <summary>What generating the records produced.</summary>
public sealed record Generated(string Yaml, int Kept, List<string> Problems);

public static class Generator
{
    static readonly string[] Header =
    [
        "# Requirement records (IKI-47-R4). One per formalised EARS requirement.",
        "# Generated by verification/records.ps1 from spec/logic.yaml: change the logic there, not here. Only status is edited here.",
        "# text is copied from the ticket and must stay identical to it; ears fails if they differ.",
        "# status: draft (drafted by a language model, not yet approved by a person, IKI-48) | approved | rejected.",
        "# when and condition say when the requirement applies and may use inputs only; response says what must then hold.",
        "",
    ];

    /// <summary>
    /// Builds requirements.yaml. Each record starts as a draft; it keeps the status it has in <paramref name="oldYaml"/>
    /// only when every other line of the record is unchanged.
    /// </summary>
    public static Generated Generate(IReadOnlyList<Logic> logic, IReadOnlyDictionary<string, string> sentences, string? oldYaml)
    {
        var problems = logic.Where(l => !sentences.ContainsKey(l.Id)).Select(l => $"{l.Id}: no sentence with this id is in the tickets").ToList();
        if (problems.Count > 0) return new Generated("", 0, problems);

        var old = OldRecords(oldYaml);
        var lines = new List<string>(Header);
        var kept = 0;
        foreach (var l in logic)
        {
            var block = Block(l, sentences[l.Id]);
            if (old.TryGetValue(block[0], out var before) && SameButStatus(before, block))
            {
                if (before[2] != block[2]) kept++;
                block[2] = before[2];
            }
            lines.AddRange(block);
            lines.Add("");
        }
        return new Generated(string.Join("\n", lines), kept, problems);
    }

    static List<string> Block(Logic l, string sentence)
    {
        var block = new List<string> { "- id: " + l.Id, "  pattern: " + l.Pattern, "  status: draft", "  text: " + Quote(sentence) };
        if (l.When is not null) block.Add($"  when: {{command: {l.When}}}");
        if (l.Condition is not null) block.Add("  condition: " + Quote(l.Condition));
        block.Add("  response: " + Quote(l.Response));
        if (l.NotFormalised is not null) block.Add("  not_formalised: " + Quote(l.NotFormalised));
        return block;
    }

    /// <summary>The records of an earlier requirements.yaml, each as its lines, by its "- id:" line.</summary>
    static Dictionary<string, string[]> OldRecords(string? yaml)
    {
        var records = new Dictionary<string, string[]>();
        if (yaml is null) return records;
        foreach (var chunk in Regex.Split(yaml.Replace("\r\n", "\n"), "^(?=- id: )", RegexOptions.Multiline))
        {
            var lines = chunk.TrimEnd('\n').Split('\n');
            if (lines[0].StartsWith("- id: ")) records[lines[0]] = lines;
        }
        return records;
    }

    static bool SameButStatus(string[] before, List<string> now) =>
        before.Length == now.Count && before[2].StartsWith("  status: ") &&
        before.Where((_, i) => i != 2).SequenceEqual(now.Where((_, i) => i != 2));

    /// <summary>A double-quoted string that YAML and JSON both read back as the same text.</summary>
    public static string Quote(string s)
    {
        var sb = new StringBuilder("\"");
        foreach (var c in s)
            sb.Append(c switch
            {
                '"' => "\\\"",
                '\\' => "\\\\",
                '\n' => "\\n",
                '\r' => "\\r",
                '\t' => "\\t",
                < ' ' => $"\\u{(int)c:x4}",
                _ => c.ToString(),
            });
        return sb.Append('"').ToString();
    }
}
