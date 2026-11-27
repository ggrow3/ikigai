using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;

[assembly: CollectionBehavior(DisableTestParallelization = true)] // some tests change environment variables, which are shared

namespace Ikigai.SpecMcp.Tests;

/// <summary>A temporary folder that is removed when the test ends.</summary>
public class TempFolder : IDisposable
{
    public string Root { get; } = Path.Combine(Path.GetTempPath(), "specmcp-tests-" + Guid.NewGuid().ToString("N"));
    public TempFolder() => Directory.CreateDirectory(Root);
    public string Write(string name, string content)
    {
        var path = Path.Combine(Root, name);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, content);
        return path;
    }
    public void Dispose() { try { Directory.Delete(Root, true); } catch (IOException) { } }
}

/// <summary>An output folder as the validator leaves it, written by hand so each test controls what the tools read.</summary>
public sealed class OutFolder : TempFolder
{
    public const string PassedRun = """
        {"baseHash":"abc123","passed":true,"provisional":false,"findings":[],
         "stages":[{"stage":"0 EARS","question":"Every sentence has its shape","passed":true}]}
        """;

    public const string FailedRun = """
        {"baseHash":"def456","passed":false,"provisional":true,
         "findings":[
           {"stage":"4 Pairs","title":"Two requirements clash","ids":["T-1-R1","T-1-R2"],"situation":"seated = 2"},
           {"stage":"2 Each","title":"Cannot be met","ids":["T-1-R3"],"situation":""}],
         "stages":[
           {"stage":"0 EARS","question":"Every sentence has its shape","passed":true},
           {"stage":"4 Pairs","question":"No two requirements clash","passed":false}]}
        """;

    public const string Translation = """
        {"items":[
           {"id":"T-1-R1","kind":"requirement","pattern":"Event-driven","status":"draft","text":"When a player joins, the game shall seat them.",
            "source":"T-1-ticket.md","formula":"(=> joined seated)","readback":"if joined then seated",
            "when":"command = Join","condition":"seated < 4","response":"outcome = Accepted","notFormalised":"the seat colour"},
           {"id":"VOCAB-seated","kind":"vocabulary","pattern":"","status":"","text":"","source":"vocabulary.yaml",
            "formula":"(>= seated 0)","readback":"seated stays within its range","when":"","condition":"","response":"","notFormalised":""}],
         "sentences":[
           {"id":"T-1-R1","pattern":"Event-driven","text":"When a player joins, the game shall seat them.","precondition":"a player joins","response":"the game shall seat them"},
           {"id":"T-1-R9","pattern":"Event-driven","text":"When a player waves, the game shall wave back.","precondition":"a player waves","response":"the game shall wave back"},
           {"id":"T-1-R8","pattern":"Ubiquitous","text":"The game shall be kind.","precondition":"","response":"The game shall be kind."}]}
        """;

    public const string ResolvedLog = """
        {"issues":[{"title":"Hand size clash","ids":["T-2-R1","T-2-R4"],"clash":"one said 5, one said 6","fix":"both now say 5"}]}
        """;

    public OutFolder Results(string json) { Write("results.json", json); return this; }
    public OutFolder Translated(string json = Translation) { Write("translation.json", json); return this; }
    public OutFolder Resolved(string json = ResolvedLog) { Write("resolved-issues.json", json); return this; }
}

/// <summary>A small real specification on disk, for the tools that run the translator and the validator.</summary>
public sealed class MiniSpec : TempFolder
{
    public string Tickets => Path.Combine(Root, "tickets");
    public string Formal => Path.Combine(Root, "spec");
    public string Out => Path.Combine(Root, "out");

    const string Vocabulary = """
        types:
          Outcome: [Accepted, Refused]
          Command: [Join, Start]
        symbols:
          - {name: command, type: Command, meaning: "the command"}
          - {name: outcome, type: Outcome, output: true, meaning: "the result"}
          - {name: seated, type: Int, state: true, min: 0, max: 4, meaning: "players seated"}
        """;

    readonly List<string> sentences = [];
    readonly List<string> records = [];

    /// <summary>Adds a ubiquitous requirement: its ticket sentence and its formal record.</summary>
    public MiniSpec Req(string id, string response, string status = "draft")
    {
        var text = $"The game shall do what {id} says.";
        sentences.Add($"- **{id}** (Ubiquitous) {text}");
        records.Add($"- {{id: {id}, pattern: ubiquitous, status: {status}, text: {JsonSerializer.Serialize(text)}, response: {JsonSerializer.Serialize(response)}}}");
        return this;
    }

    public MiniSpec Sentence(string line) { sentences.Add(line); return this; }

    public MiniSpec Save()
    {
        Write(Path.Combine("tickets", "T-1-ticket.md"), "# Ticket\n\n" + string.Join("\n", sentences) + "\n");
        Write(Path.Combine("spec", "vocabulary.yaml"), Vocabulary);
        Write(Path.Combine("spec", "rules.yaml"), "[]");
        Write(Path.Combine("spec", "requirements.yaml"), records.Count == 0 ? "[]" : string.Join("\n", records));
        Write(Path.Combine("spec", "exclusions.yaml"), "[]");
        return this;
    }
}

/// <summary>Sets an environment variable for the length of a test and puts the old value back.</summary>
public sealed class Env : IDisposable
{
    readonly string name;
    readonly string? old;
    public Env(string name, string? value)
    {
        this.name = name;
        old = Environment.GetEnvironmentVariable(name);
        Environment.SetEnvironmentVariable(name, value);
    }
    public void Dispose() => Environment.SetEnvironmentVariable(name, old);
}

/// <summary>The server started as its own process, spoken to in the Model Context Protocol over standard input and output.</summary>
public sealed class ServerProcess : IDisposable
{
    static readonly TimeSpan Patience = TimeSpan.FromSeconds(60);
    readonly Process process;
    int nextId;

    public ServerProcess(params (string Name, string Value)[] environment)
    {
        var psi = new ProcessStartInfo("dotnet")
        {
            RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true,
        };
        psi.ArgumentList.Add(typeof(SpecTools).Assembly.Location);
        foreach (var (name, value) in environment) psi.Environment[name] = value;
        process = Process.Start(psi)!;
        process.ErrorDataReceived += (_, _) => { };   // logs go to standard error; drain them so the server never blocks
        process.BeginErrorReadLine();
        var hello = Request("initialize", new JsonObject
        {
            ["protocolVersion"] = "2025-06-18",
            ["capabilities"] = new JsonObject(),
            ["clientInfo"] = new JsonObject { ["name"] = "tests", ["version"] = "1" },
        });
        ServerName = hello["serverInfo"]?["name"]?.GetValue<string>() ?? "";
        Send(new JsonObject { ["jsonrpc"] = "2.0", ["method"] = "notifications/initialized" });
    }

    public string ServerName { get; }

    /// <summary>Every line the server wrote to standard output so far. Each must be a protocol message.</summary>
    public List<string> Lines { get; } = [];

    public JsonNode Request(string method, JsonObject? parameters = null)
    {
        var id = ++nextId;
        var message = new JsonObject { ["jsonrpc"] = "2.0", ["id"] = id, ["method"] = method };
        if (parameters is not null) message["params"] = parameters;
        Send(message);
        while (true)
        {
            var read = process.StandardOutput.ReadLineAsync();
            if (!read.Wait(Patience)) throw new TimeoutException($"No answer to {method} within {Patience.TotalSeconds} seconds.");
            var line = read.Result ?? throw new InvalidOperationException($"The server closed its output before answering {method}.");
            Lines.Add(line);
            var node = JsonNode.Parse(line)!;
            if (node["id"]?.GetValue<int>() != id) continue;       // a notification from the server
            if (node["error"] is { } error) throw new InvalidOperationException(error.ToJsonString());
            return node["result"]!;
        }
    }

    /// <summary>Calls a tool and returns its text and whether the server marked the result as an error.</summary>
    public (string Text, bool IsError) Call(string tool, JsonObject? arguments = null)
    {
        var result = Request("tools/call", new JsonObject { ["name"] = tool, ["arguments"] = arguments ?? new JsonObject() });
        var text = string.Join("\n", result["content"]!.AsArray().Select(c => c!["text"]?.GetValue<string>() ?? ""));
        return (text, result["isError"]?.GetValue<bool>() ?? false);
    }

    void Send(JsonObject message)
    {
        process.StandardInput.WriteLine(message.ToJsonString());
        process.StandardInput.Flush();
    }

    public void Dispose()
    {
        try { process.StandardInput.Close(); if (!process.WaitForExit(5000)) process.Kill(true); }
        catch (InvalidOperationException) { }
        process.Dispose();
    }
}
