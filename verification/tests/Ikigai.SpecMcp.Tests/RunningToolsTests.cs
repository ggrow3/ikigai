namespace Ikigai.SpecMcp.Tests;

/// <summary>The tools that run the translator and the validator as separate programs: ears_lint, ears_translate, validate.</summary>
public class RunningToolsTests
{
    // ---- ears_lint

    [Fact]
    public void Lint_passes_well_formed_sentences()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        var text = SpecTools.Lint(s.Tickets);
        Assert.StartsWith("PASSED\n", text);
        Assert.Contains("1 requirements read, 0 problems", text);
    }

    [Fact]
    public void Lint_fails_a_sentence_that_does_not_fit_its_pattern_and_names_it()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted")
            .Sentence("- **T-1-R2** (Event-driven) The game shall start without any trigger.").Save();
        var text = SpecTools.Lint(s.Tickets);
        Assert.StartsWith("FAILED\n", text);
        Assert.Contains("T-1-R2", text);
        Assert.Contains("1 problems", text);
    }

    // ---- ears_translate

    [Fact]
    public void Translate_writes_the_translation_and_the_script_to_the_out_folder()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        var text = SpecTools.Translate(s.Tickets, s.Formal, s.Out);
        Assert.StartsWith("PASSED\n", text);
        Assert.Contains("\"T-1-R1\"", File.ReadAllText(Path.Combine(s.Out, "translation.json")));
        Assert.Contains(":named T-1-R1", File.ReadAllText(Path.Combine(s.Out, "translation.smt2")));
    }

    [Fact]
    public void Translate_fails_a_record_that_does_not_translate()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Nonsense").Save();
        var text = SpecTools.Translate(s.Tickets, s.Formal, s.Out);
        Assert.StartsWith("FAILED\n", text);
        Assert.Contains("T-1-R1", text);
    }

    [Fact]
    public void Translate_output_can_be_read_back_by_the_reading_tools()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        SpecTools.Translate(s.Tickets, s.Formal, s.Out);
        Assert.Contains("response: outcome == Accepted", SpecTools.Explain("T-1-R1", s.Out));
        Assert.Contains(":named T-1-R1", SpecTools.Smt(s.Out));
    }

    // ---- validate

    [Fact]
    public void Validate_passes_requirements_that_agree_and_leaves_results_for_list_issues()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        var report = SpecTools.Validate(s.Tickets, s.Formal, s.Out);
        Assert.Contains("RESULT: PASSED", report);
        Assert.DoesNotContain("RESULT: FAILED", report);
        var issues = SpecTools.Issues(s.Out);
        Assert.StartsWith("Last run: PASSED (provisional: draft records included)", issues);
        Assert.Contains("Open issues: 0", issues);
    }

    [Fact]
    public void Validate_fails_two_requirements_that_contradict_and_names_both()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Req("T-1-R2", "outcome == Refused").Save();
        var report = SpecTools.Validate(s.Tickets, s.Formal, s.Out);
        Assert.Contains("RESULT: FAILED", report);
        var issues = SpecTools.Issues(s.Out);
        Assert.StartsWith("Last run: FAILED", issues);
        Assert.Contains("T-1-R1, T-1-R2", issues);
        Assert.Contains("Z3 verdict in the last run:\n- [stage", SpecTools.Explain("T-1-R1", s.Out).Replace("\r\n", "\n"));
    }

    [Fact]
    public void Validate_with_approved_only_leaves_draft_records_out()
    {
        // The two drafts contradict; with drafts left out only the approved record remains, and the run passes.
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted", "approved")
            .Req("T-1-R2", "outcome == Refused").Save();
        Assert.StartsWith("Last run: FAILED", Issues(SpecTools.Validate(s.Tickets, s.Formal, s.Out), s));
        var report = SpecTools.Validate(s.Tickets, s.Formal, s.Out, approvedOnly: true);
        Assert.StartsWith("Last run: PASSED, base hash", Issues(report, s));
    }

    static string Issues(string report, MiniSpec s)
    {
        Assert.NotEqual("", report);
        return SpecTools.Issues(s.Out);
    }

    // ---- when a program is missing

    [Fact]
    public void A_tool_says_what_to_build_when_the_translator_is_not_built()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        var missing = Path.Combine(s.Root, "nowhere", "EarsTranslator.dll");
        using var env = new Env("IKIGAI_EARS_DLL", missing);
        var e = Assert.Throws<InvalidOperationException>(() => SpecTools.Lint(s.Tickets));
        Assert.Equal($"{missing} is not built. Build EarsTranslator.slnx in the EARS tools folder first, in the same configuration as this server, or set EARS_HOME to where the tools are.", e.Message);
    }

    [Fact]
    public void Validate_returns_the_validators_own_message_when_the_translator_is_missing()
    {
        using var s = new MiniSpec().Req("T-1-R1", "outcome == Accepted").Save();
        using var env = new Env("IKIGAI_EARS_DLL", Path.Combine(s.Root, "nowhere", "EarsTranslator.dll"));
        var text = SpecTools.Validate(s.Tickets, s.Formal, s.Out);
        Assert.NotEqual("", text);
        Assert.False(File.Exists(Path.Combine(s.Out, "results.json")) && SpecTools.Issues(s.Out).StartsWith("Last run: PASSED"));
    }
}

/// <summary>Where the server looks for the two programs and the default folders.</summary>
public class PathsTests
{
    static readonly string Root = FindRoot();

    static string FindRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Ikigai.SpecTools.slnx"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("Ikigai.SpecTools.slnx was not found above the test folder.");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Folders_left_out_default_to_this_repository(string? given)
    {
        Assert.Equal(Path.Combine(Directory.GetParent(Root)!.FullName, "specs"), Paths.Tickets(given));
        Assert.Equal(Path.Combine(Root, "spec"), Paths.Spec(given));
        Assert.Equal(Path.Combine(Root, "out"), Paths.Out(given));
    }

    [Fact]
    public void Folders_that_are_given_are_used_as_they_are()
    {
        Assert.Equal(@"a;b", Paths.Tickets("a;b"));
        Assert.Equal("my-spec", Paths.Spec("my-spec"));
        Assert.Equal("my-out", Paths.Out("my-out"));
    }

    [Fact]
    public void The_ears_tools_are_looked_for_beside_this_repository()
    {
        using var home = new Env("EARS_HOME", null);
        Assert.Equal(Path.Combine(Directory.GetParent(Directory.GetParent(Root)!.FullName)!.FullName, "ears"), Paths.EarsHome);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void The_ears_tools_can_be_pointed_elsewhere_by_an_environment_variable(string? unset)
    {
        using (new Env("EARS_HOME", Path.Combine("d:", "tools", "ears")))
        using (new Env("IKIGAI_EARS_DLL", unset))
        using (new Env("IKIGAI_VALIDATOR_DLL", null))
        {
            Assert.Equal(Path.Combine("d:", "tools", "ears"), Paths.EarsHome);
            Assert.StartsWith(Path.Combine("d:", "tools", "ears", "src", "EarsValidator", "bin"), Paths.Validator);
            if (unset is null) Assert.StartsWith(Path.Combine("d:", "tools", "ears", "src", "EarsTranslator", "bin"), Paths.Ears);
        }
        using (new Env("EARS_HOME", unset)) Assert.EndsWith(Path.DirectorySeparatorChar + "ears", Paths.EarsHome);
    }

    [Fact]
    public void The_validator_is_found_in_the_ears_tools_in_the_same_configuration()
    {
        using var env = new Env("IKIGAI_VALIDATOR_DLL", null);
        var bin = new DirectoryInfo(AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar));
        Assert.Equal(Path.Combine(Paths.EarsHome, "src", "EarsValidator", "bin", bin.Parent!.Name, bin.Name, "EarsValidator.dll"), Paths.Validator);
        Assert.True(File.Exists(Paths.Validator));
    }

    [Fact]
    public void The_validator_can_be_pointed_elsewhere_by_an_environment_variable()
    {
        using var env = new Env("IKIGAI_VALIDATOR_DLL", "elsewhere.dll");
        Assert.Equal("elsewhere.dll", Paths.Validator);
    }

    [Fact]
    public void Validate_says_what_to_build_when_the_validator_is_not_built()
    {
        using var env = new Env("IKIGAI_VALIDATOR_DLL", "nowhere.dll");
        var e = Assert.Throws<InvalidOperationException>(() => SpecTools.Validate("t", "s", "o"));
        Assert.StartsWith("nowhere.dll is not built.", e.Message);
    }

    [Fact]
    public void The_translator_is_found_in_the_ears_tools_in_the_same_configuration()
    {
        using var env = new Env("IKIGAI_EARS_DLL", null);
        var bin = new DirectoryInfo(AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar));
        Assert.Equal(Path.Combine(Paths.EarsHome, "src", "EarsTranslator", "bin", bin.Parent!.Name, bin.Name, "EarsTranslator.dll"), Paths.Ears);
        Assert.True(File.Exists(Paths.Ears));
    }

    [Fact]
    public void The_translator_can_be_pointed_elsewhere_by_an_environment_variable()
    {
        using var env = new Env("IKIGAI_EARS_DLL", "elsewhere.dll");
        Assert.Equal("elsewhere.dll", Paths.Ears);
    }
}
