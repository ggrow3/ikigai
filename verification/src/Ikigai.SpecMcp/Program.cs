// MCP server for the specification tools. It speaks the Model Context Protocol over standard input and output,
// and does its work by running the two programs of the separate EARS project, the translator and the Z3 validator,
// as separate processes.
// It holds no translation or checking logic of its own.
//
//   dotnet Ikigai.SpecMcp.dll
//
// Every tool takes optional folders. Left out, they default to this repository: the tickets in ../specs,
// the formal spec in verification/spec and the output in verification/out.
using System.ComponentModel;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using ModelContextProtocol.Server;

var builder = Host.CreateApplicationBuilder(args);
builder.Logging.ClearProviders();
builder.Logging.AddConsole(o => o.LogToStandardErrorThreshold = LogLevel.Trace); // stdout carries the protocol only
builder.Services.AddMcpServer().WithStdioServerTransport().WithToolsFromAssembly();
await builder.Build().RunAsync();

[McpServerToolType]
public static class SpecTools
{
    const string TicketsHelp = "Folder holding the ticket files (KEY-number-title.md). Several projects' folders can be given separated by semicolons; they are then checked together as one set.";
    const string SpecHelp = "Folder holding the formal spec: vocabulary.yaml, rules.yaml, requirements.yaml, exclusions.yaml.";
    const string OutHelp = "Folder the tools write translation.json, the .smt2 script, results.json and report.md to.";

    [McpServerTool(Name = "ears_lint"), Description("Checks that every EARS requirement sentence in the tickets has the shape of its labelled pattern. Fast; does not use Z3.")]
    public static string Lint([Description(TicketsHelp)] string? tickets = null)
    {
        var r = Run(Paths.Ears, "lint", "--specs", Paths.Tickets(tickets));
        return $"{(r.Code == 0 ? "PASSED" : "FAILED")}\n{r.Output}";
    }

    [McpServerTool(Name = "ears_translate"), Description("Translates the formalised EARS requirements to SMT-LIB without running Z3. Reports records that do not translate or no longer match their ticket sentence.")]
    public static string Translate([Description(TicketsHelp)] string? tickets = null, [Description(SpecHelp)] string? spec = null, [Description(OutHelp)] string? @out = null)
    {
        var r = Run(Paths.Ears, "translate", "--specs", Paths.Tickets(tickets), "--spec", Paths.Spec(spec), "--out", Paths.Out(@out));
        return $"{(r.Code == 0 ? "PASSED" : "FAILED")}\n{r.Output}";
    }

    [McpServerTool(Name = "validate"), Description("Runs the full validation: EARS sentence check, translation, then Z3 checks that the rule tables and requirements do not contradict themselves or each other. Returns the report. Takes from half a minute to several minutes.")]
    public static string Validate([Description(TicketsHelp)] string? tickets = null, [Description(SpecHelp)] string? spec = null, [Description(OutHelp)] string? @out = null,
        [Description("Leave draft records out, so the result rests only on records a person has approved.")] bool approvedOnly = false)
    {
        var a = new List<string> { "analyse", "--ears", Paths.Ears, "--specs", Paths.Tickets(tickets), "--spec", Paths.Spec(spec), "--out", Paths.Out(@out) };
        if (approvedOnly) a.AddRange(["--approved-only", "true"]);
        var r = Run(Paths.Validator, a.ToArray());
        return r.Output.Length > 0 ? r.Output : $"The validator exited with code {r.Code} and no output.";
    }

    [McpServerTool(Name = "list_issues"), Description("Lists the issues from the last validation run: open findings with the requirement ids involved and the situation Z3 found, and the log of issues fixed earlier. Does not run anything.")]
    public static string Issues([Description(OutHelp)] string? @out = null)
    {
        var dir = Paths.Out(@out);
        using var results = Load(dir, "results.json");
        var root = results.RootElement;
        var sb = new StringBuilder();
        sb.AppendLine($"Last run: {(root.GetProperty("passed").GetBoolean() ? "PASSED" : "FAILED")}{(root.GetProperty("provisional").GetBoolean() ? " (provisional: draft records included)" : "")}, base hash {root.GetProperty("baseHash").GetString()}");
        var findings = root.GetProperty("findings").EnumerateArray().ToList();
        sb.AppendLine().AppendLine($"Open issues: {findings.Count}");
        foreach (var f in findings)
        {
            sb.AppendLine($"- [stage {S(f, "stage")}] {S(f, "title")}");
            sb.AppendLine($"  ids: {Ids(f)}");
            if (S(f, "situation").Length > 0) sb.AppendLine($"  situation: {S(f, "situation")}");
        }
        foreach (var s in root.GetProperty("stages").EnumerateArray().Where(s => !s.GetProperty("passed").GetBoolean()))
            sb.AppendLine($"- stage failed: {S(s, "stage")} ({S(s, "question")})");
        var log = Path.Combine(dir, "resolved-issues.json");
        if (File.Exists(log))
        {
            using var fixedLog = JsonDocument.Parse(File.ReadAllText(log));
            var issues = fixedLog.RootElement.GetProperty("issues").EnumerateArray().ToList();
            sb.AppendLine().AppendLine($"Fixed earlier (hand-written log, not re-checked): {issues.Count}");
            foreach (var i in issues)
                sb.AppendLine($"- {S(i, "title")} [{Ids(i)}]").AppendLine($"  clash: {S(i, "clash")}").AppendLine($"  fix: {S(i, "fix")}");
        }
        return sb.ToString();
    }

    [McpServerTool(Name = "explain_requirement"), Description("Shows how one requirement was translated: its EARS sentence, its record (when, condition, response), the SMT-LIB assertion given to Z3, and any open finding that names it. Uses the last translation; does not run anything.")]
    public static string Explain([Description("Requirement, table rule or vocabulary constraint id, for example IKI-20-R4.")] string id, [Description(OutHelp)] string? @out = null)
    {
        var dir = Paths.Out(@out);
        using var translation = Load(dir, "translation.json");
        bool Is(JsonElement e) => S(e, "id").Equals(id, StringComparison.OrdinalIgnoreCase);
        var item = translation.RootElement.GetProperty("items").EnumerateArray().FirstOrDefault(Is);
        if (item.ValueKind == JsonValueKind.Undefined)
        {
            var sentence = translation.RootElement.GetProperty("sentences").EnumerateArray().FirstOrDefault(Is);
            if (sentence.ValueKind == JsonValueKind.Undefined) return $"{id} is not in the tickets that were last translated.";
            var pre = S(sentence, "precondition");
            return $"{S(sentence, "id")} ({S(sentence, "pattern")}) is in the tickets but has no formal record, so Z3 says nothing about it.\n" +
                   $"Sentence: {S(sentence, "text")}\nWhen it applies: {(pre.Length > 0 ? pre : "always")}\nWhat must happen: {S(sentence, "response")}";
        }
        var sb = new StringBuilder();
        var labels = new[] { S(item, "kind"), S(item, "pattern"), S(item, "status") }.Where(x => x.Length > 0);
        sb.AppendLine($"{S(item, "id")} ({string.Join(", ", labels)}) from {S(item, "source")}");
        if (S(item, "text").Length > 0) sb.AppendLine($"Sentence: {S(item, "text")}");
        if (S(item, "when").Length > 0) sb.AppendLine($"when: {S(item, "when")}");
        if (S(item, "condition").Length > 0) sb.AppendLine($"condition: {S(item, "condition")}");
        sb.AppendLine($"response: {S(item, "response")}");
        if (S(item, "notFormalised").Length > 0) sb.AppendLine($"left in English: {S(item, "notFormalised")}");
        sb.AppendLine($"Read back: {S(item, "readback")}");
        sb.AppendLine($"SMT-LIB: (assert (! {S(item, "formula")} :named {S(item, "id")}))");
        var resultsPath = Path.Combine(dir, "results.json");
        if (File.Exists(resultsPath))
        {
            using var results = JsonDocument.Parse(File.ReadAllText(resultsPath));
            var mine = results.RootElement.GetProperty("findings").EnumerateArray()
                .Where(f => f.GetProperty("ids").EnumerateArray().Any(x => x.GetString() == S(item, "id"))).ToList();
            sb.AppendLine(mine.Count == 0 ? "Z3 verdict in the last run: no finding names this item." : "Z3 verdict in the last run:");
            foreach (var f in mine) sb.AppendLine($"- [stage {S(f, "stage")}] {S(f, "title")} ({Ids(f)}) {S(f, "situation")}");
        }
        return sb.ToString();
    }

    [McpServerTool(Name = "get_smt_script"), Description("Returns the complete SMT-LIB script from the last translation, one named assertion per record. Any SMT solver can run it.")]
    public static string Smt([Description(OutHelp)] string? @out = null)
    {
        var file = Directory.GetFiles(Paths.Out(@out), "*.smt2").FirstOrDefault()
                   ?? throw new InvalidOperationException("No .smt2 file found. Run ears_translate or validate first.");
        return File.ReadAllText(file);
    }

    static string S(JsonElement e, string name) => e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";
    static string Ids(JsonElement e) => string.Join(", ", e.GetProperty("ids").EnumerateArray().Select(x => x.GetString()));

    static JsonDocument Load(string dir, string name)
    {
        var path = Path.Combine(dir, name);
        if (!File.Exists(path)) throw new InvalidOperationException($"{path} does not exist. Run validate first.");
        return JsonDocument.Parse(File.ReadAllText(path));
    }

    static (int Code, string Output) Run(string dll, params string[] a)
    {
        if (!File.Exists(dll)) throw new InvalidOperationException($"{dll} is not built. Build EarsTranslator.slnx in the EARS tools folder first, in the same configuration as this server, or set EARS_HOME to where the tools are.");
        var psi = new ProcessStartInfo("dotnet")
        {
            RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true, UseShellExecute = false, CreateNoWindow = true,
        };
        psi.ArgumentList.Add(dll);
        foreach (var x in a) psi.ArgumentList.Add(x);
        using var p = Process.Start(psi)!;
        p.StandardInput.Close();                       // the child must never read the protocol stream
        var err = p.StandardError.ReadToEndAsync();
        var text = p.StandardOutput.ReadToEnd();
        p.WaitForExit();
        return (p.ExitCode, (text + err.Result).Trim());
    }
}

/// <summary>Finds the two programs and the default folders from where this server was built.</summary>
public static class Paths
{
    // This program runs from <root>/src/Ikigai.SpecMcp/bin/<configuration>/<framework>/
    static readonly DirectoryInfo Bin = new(AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
    static readonly string Root = Environment.GetEnvironmentVariable("IKIGAI_SPECTOOLS_ROOT")
                                  ?? Path.GetFullPath(Path.Combine(Bin.FullName, "..", "..", "..", "..", ".."));
    /// <summary>
    /// The EARS tools are a separate repository: the folder named by the environment variable EARS_HOME,
    /// or else a folder named ears beside this repository.
    /// </summary>
    public static string EarsHome => Environment.GetEnvironmentVariable("EARS_HOME") is { Length: > 0 } given
        ? given : Path.GetFullPath(Path.Combine(Root, "..", "..", "ears"));

    static string EarsProgram(string project) => Path.Combine(EarsHome, "src", project, "bin", Bin.Parent!.Name, Bin.Name, project + ".dll");

    // IKIGAI_EARS_DLL and IKIGAI_VALIDATOR_DLL override where the two programs are looked for.
    public static string Ears => Environment.GetEnvironmentVariable("IKIGAI_EARS_DLL") ?? EarsProgram("EarsTranslator");
    public static string Validator => Environment.GetEnvironmentVariable("IKIGAI_VALIDATOR_DLL") ?? EarsProgram("EarsValidator");
    public static string Tickets(string? given) => string.IsNullOrWhiteSpace(given) ? Path.GetFullPath(Path.Combine(Root, "..", "specs")) : given;
    public static string Spec(string? given) => string.IsNullOrWhiteSpace(given) ? Path.Combine(Root, "spec") : given;
    public static string Out(string? given) => string.IsNullOrWhiteSpace(given) ? Path.Combine(Root, "out") : given;
}
