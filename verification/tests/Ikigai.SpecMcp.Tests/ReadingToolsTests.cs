namespace Ikigai.SpecMcp.Tests;

/// <summary>The tools that only read what the last run left behind: list_issues, explain_requirement, get_smt_script.</summary>
public class ReadingToolsTests
{
    static string N(string s) => s.Replace("\r\n", "\n");

    // ---- list_issues

    [Fact]
    public void Issues_of_a_clean_run_are_reported_as_passed_with_none_open()
    {
        using var o = new OutFolder().Results(OutFolder.PassedRun);
        Assert.Equal("Last run: PASSED, base hash abc123\n\nOpen issues: 0\n", N(SpecTools.Issues(o.Root)));
    }

    [Fact]
    public void Issues_of_a_failed_run_list_each_finding_and_each_failed_stage()
    {
        using var o = new OutFolder().Results(OutFolder.FailedRun);
        Assert.Equal(
            "Last run: FAILED (provisional: draft records included), base hash def456\n\n" +
            "Open issues: 2\n" +
            "- [stage 4 Pairs] Two requirements clash\n  ids: T-1-R1, T-1-R2\n  situation: seated = 2\n" +
            "- [stage 2 Each] Cannot be met\n  ids: T-1-R3\n" +
            "- stage failed: 4 Pairs (No two requirements clash)\n",
            N(SpecTools.Issues(o.Root)));
    }

    [Fact]
    public void Issues_include_the_log_of_issues_fixed_earlier_when_it_is_there()
    {
        using var o = new OutFolder().Results(OutFolder.PassedRun).Resolved();
        Assert.Equal(
            "Last run: PASSED, base hash abc123\n\nOpen issues: 0\n\n" +
            "Fixed earlier (hand-written log, not re-checked): 1\n" +
            "- Hand size clash [T-2-R1, T-2-R4]\n  clash: one said 5, one said 6\n  fix: both now say 5\n",
            N(SpecTools.Issues(o.Root)));
    }

    [Fact]
    public void Issues_without_a_run_say_to_run_validate_first()
    {
        using var o = new OutFolder();
        var e = Assert.Throws<InvalidOperationException>(() => SpecTools.Issues(o.Root));
        Assert.Equal($"{Path.Combine(o.Root, "results.json")} does not exist. Run validate first.", e.Message);
    }

    // ---- explain_requirement

    [Fact]
    public void Explain_shows_the_whole_record_and_the_assertion()
    {
        using var o = new OutFolder().Translated();
        Assert.Equal(
            "T-1-R1 (requirement, Event-driven, draft) from T-1-ticket.md\n" +
            "Sentence: When a player joins, the game shall seat them.\n" +
            "when: command = Join\n" +
            "condition: seated < 4\n" +
            "response: outcome = Accepted\n" +
            "left in English: the seat colour\n" +
            "Read back: if joined then seated\n" +
            "SMT-LIB: (assert (! (=> joined seated) :named T-1-R1))\n",
            N(SpecTools.Explain("T-1-R1", o.Root)));
    }

    [Fact]
    public void Explain_leaves_out_the_parts_an_item_does_not_have()
    {
        using var o = new OutFolder().Translated();
        Assert.Equal(
            "VOCAB-seated (vocabulary) from vocabulary.yaml\n" +
            "response: \n" +
            "Read back: seated stays within its range\n" +
            "SMT-LIB: (assert (! (>= seated 0) :named VOCAB-seated))\n",
            N(SpecTools.Explain("VOCAB-seated", o.Root)));
    }

    [Fact]
    public void Explain_finds_an_id_whatever_its_letter_case()
    {
        using var o = new OutFolder().Translated();
        Assert.StartsWith("T-1-R1 (requirement", SpecTools.Explain("t-1-r1", o.Root));
        Assert.StartsWith("T-1-R9 (Event-driven) is in the tickets", SpecTools.Explain("t-1-r9", o.Root));
    }

    [Fact]
    public void Explain_says_when_no_finding_names_the_item()
    {
        using var o = new OutFolder().Translated().Results(OutFolder.PassedRun);
        Assert.EndsWith(":named T-1-R1))\nZ3 verdict in the last run: no finding names this item.\n", N(SpecTools.Explain("T-1-R1", o.Root)));
    }

    [Fact]
    public void Explain_lists_only_the_findings_that_name_the_item()
    {
        using var o = new OutFolder().Translated().Results(OutFolder.FailedRun);
        Assert.EndsWith(
            ":named T-1-R1))\nZ3 verdict in the last run:\n- [stage 4 Pairs] Two requirements clash (T-1-R1, T-1-R2) seated = 2\n",
            N(SpecTools.Explain("T-1-R1", o.Root)));
    }

    [Fact]
    public void Explain_of_a_sentence_without_a_record_says_z3_is_silent_on_it()
    {
        using var o = new OutFolder().Translated();
        Assert.Equal(
            "T-1-R9 (Event-driven) is in the tickets but has no formal record, so Z3 says nothing about it.\n" +
            "Sentence: When a player waves, the game shall wave back.\n" +
            "When it applies: a player waves\n" +
            "What must happen: the game shall wave back",
            SpecTools.Explain("T-1-R9", o.Root));
    }

    [Fact]
    public void Explain_of_a_sentence_with_no_precondition_says_it_always_applies()
    {
        using var o = new OutFolder().Translated();
        Assert.Contains("\nWhen it applies: always\n", SpecTools.Explain("T-1-R8", o.Root));
    }

    [Fact]
    public void Explain_of_an_unknown_id_says_it_is_not_in_the_tickets()
    {
        using var o = new OutFolder().Translated();
        Assert.Equal("T-7-R7 is not in the tickets that were last translated.", SpecTools.Explain("T-7-R7", o.Root));
    }

    [Fact]
    public void Explain_without_a_translation_says_to_run_validate_first()
    {
        using var o = new OutFolder();
        var e = Assert.Throws<InvalidOperationException>(() => SpecTools.Explain("T-1-R1", o.Root));
        Assert.Equal($"{Path.Combine(o.Root, "translation.json")} does not exist. Run validate first.", e.Message);
    }

    // ---- get_smt_script

    [Fact]
    public void Smt_returns_the_script_file_unchanged()
    {
        using var o = new OutFolder();
        o.Write("notes.txt", "not the script");
        o.Write("translation.smt2", "(assert true)\n(check-sat)\n");
        Assert.Equal("(assert true)\n(check-sat)\n", SpecTools.Smt(o.Root));
    }

    [Fact]
    public void Smt_without_a_script_says_what_to_run()
    {
        using var o = new OutFolder();
        o.Write("notes.txt", "not the script");
        var e = Assert.Throws<InvalidOperationException>(() => SpecTools.Smt(o.Root));
        Assert.Equal("No .smt2 file found. Run ears_translate or validate first.", e.Message);
    }
}
