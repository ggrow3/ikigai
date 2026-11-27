using System.Text.Json.Nodes;

namespace Ikigai.SpecMcp.Tests;

/// <summary>The server as a client sees it: started as a process and spoken to over standard input and output.</summary>
public class ProtocolTests
{
    [Fact]
    public void The_server_offers_exactly_the_six_tools_each_with_a_description()
    {
        using var server = new ServerProcess();
        var tools = server.Request("tools/list")["tools"]!.AsArray();
        Assert.Equal(
            ["ears_lint", "ears_translate", "explain_requirement", "get_smt_script", "list_issues", "validate"],
            tools.Select(t => t!["name"]!.GetValue<string>()).Order().ToArray());
        Assert.All(tools, t => Assert.True(t!["description"]!.GetValue<string>().Length > 20));
    }

    [Fact]
    public void Tool_arguments_are_named_and_only_the_requirement_id_is_required()
    {
        using var server = new ServerProcess();
        var tools = server.Request("tools/list")["tools"]!.AsArray().ToDictionary(t => t!["name"]!.GetValue<string>(), t => t!["inputSchema"]!);
        string[] Args(string tool) => tools[tool]["properties"]!.AsObject().Select(p => p.Key).Order().ToArray();
        string[] Required(string tool) => tools[tool]["required"]?.AsArray().Select(x => x!.GetValue<string>()).ToArray() ?? [];

        Assert.Equal(["tickets"], Args("ears_lint"));
        Assert.Equal(["out", "spec", "tickets"], Args("ears_translate"));
        Assert.Equal(["approvedOnly", "out", "spec", "tickets"], Args("validate"));
        Assert.Equal(["out"], Args("list_issues"));
        Assert.Equal(["id", "out"], Args("explain_requirement"));
        Assert.Equal(["out"], Args("get_smt_script"));
        Assert.Equal(["id"], Required("explain_requirement"));
        Assert.All(new[] { "ears_lint", "ears_translate", "validate", "list_issues", "get_smt_script" }, t => Assert.Empty(Required(t)));
    }

    [Fact]
    public void A_tool_call_returns_the_tools_text()
    {
        using var o = new OutFolder().Translated();
        using var server = new ServerProcess();
        var (text, isError) = server.Call("explain_requirement", new JsonObject { ["id"] = "T-7-R7", ["out"] = o.Root });
        Assert.False(isError);
        Assert.Equal("T-7-R7 is not in the tickets that were last translated.", text);
    }

    [Fact]
    public void A_tool_that_fails_returns_an_error_result_and_the_server_keeps_answering()
    {
        using var o = new OutFolder();
        using var server = new ServerProcess();
        Assert.True(server.Call("list_issues", new JsonObject { ["out"] = o.Root }).IsError);
        o.Results(OutFolder.PassedRun);
        var (text, isError) = server.Call("list_issues", new JsonObject { ["out"] = o.Root });
        Assert.False(isError);
        Assert.StartsWith("Last run: PASSED, base hash abc123", text);
    }

    [Fact]
    public void Standard_output_carries_protocol_messages_only_even_while_a_tool_runs_another_program()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        using var server = new ServerProcess();
        var (text, isError) = server.Call("ears_lint", new JsonObject { ["tickets"] = s.Tickets });
        Assert.False(isError);
        Assert.StartsWith("PASSED\n", text);
        Assert.All(server.Lines, line => Assert.Equal("2.0", JsonNode.Parse(line)!["jsonrpc"]!.GetValue<string>()));
    }

    [Fact]
    public void The_default_folders_follow_the_root_given_in_the_environment()
    {
        using var root = new TempFolder();
        root.Write(Path.Combine("out", "results.json"), OutFolder.PassedRun.Replace("abc123", "from-another-root"));
        using var server = new ServerProcess(("IKIGAI_SPECTOOLS_ROOT", root.Root));
        Assert.StartsWith("Last run: PASSED, base hash from-another-root", server.Call("list_issues").Text);
    }
}
