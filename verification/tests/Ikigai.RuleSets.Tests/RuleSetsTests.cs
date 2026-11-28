using System.Runtime.CompilerServices;
using System.Text.Json.Nodes;

[assembly: CollectionBehavior(DisableTestParallelization = true)] // tests capture the console, which is shared

namespace Ikigai.RuleSets.Tests;

/// <summary>The tool that makes the validator's tables and the server's rule set document from one source file (IKI-50-R4).</summary>
public class RuleSetsTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("ikigai-rules-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    private static string Repository([CallerFilePath] string here = "") => Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "..", "..", ".."));
    private static string StandardFile => Path.Combine(Repository(), "rules", "standard.yaml");
    private static Source Standard() => RuleSource.Read(File.ReadAllText(StandardFile));
    private static readonly Validation Passed = new(true, false, "abc123def456abc123def456", "Z3 4.12.2.0");

    private static string Said(Func<int> run, out int exit)
    {
        var before = Console.Out;
        using var heard = new StringWriter();
        Console.SetOut(heard);
        try { exit = run(); }
        finally { Console.SetOut(before); }
        return heard.ToString();
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R4")]
    public void The_tables_hold_a_row_for_each_row_of_the_source()
    {
        var tables = Tables.Generate(Standard());
        Assert.Contains("- {id: TABLE-40-players-2, source: IKI-40 variant table, condition: players == 2,\n   response: variant == Duo and slotsPerSubject == 8 and authorsPerSubject == 1 and cardsWritten == 8 and cardsReceived == 8}\n", tables);
        Assert.Contains("- {id: TABLE-40-players-6, source: IKI-40 variant table, condition: players == 6,\n   response: variant == Standard and slotsPerSubject == 3 and authorsPerSubject == 5 and cardsWritten == 15 and cardsReceived == 15}\n", tables);
        Assert.Contains("- {id: TABLE-40-players-9-to-16, source: IKI-40 variant table, condition: players >= 9 and players <= 16,\n   response: variant == LargeGroup and slotsPerSubject == 3 and authorsPerSubject == 4 and cardsWritten == 12 and cardsReceived == 12}\n", tables);
        Assert.Contains("- {id: TABLE-19-players-8, source: IKI-19 allocation table, condition: players == 8, response: slotsPerSubject == 2 and cardsWritten == 14 and cardsReceived == 14}\n", tables);
        Assert.DoesNotContain("TABLE-19-players-2,", tables);
        Assert.DoesNotContain("TABLE-19-players-9", tables);
        Assert.Contains("response: \"writingSeconds == 360 and buildingSeconds == 180 and votingSeconds == ite(variant == LargeGroup, 20, 45)\"}\n", tables);
        Assert.Contains("condition: not limitChanged and not (departures and hand < 4),\n   response: limit == (hand + 1) div 2}\n", tables);
        Assert.Contains("condition: limitChanged,\n   response: limit * 4 >= hand and limit <= hand}\n", tables);
        Assert.Equal(17, tables.Split('\n').Count(line => line.StartsWith("- {id: ", StringComparison.Ordinal)));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R4")]
    public void The_tables_in_the_repository_are_what_the_standard_source_gives()
    {
        var kept = File.ReadAllText(Path.Combine(Repository(), "verification", "spec", "rules.yaml")).Replace("\r\n", "\n");
        Assert.Equal(Tables.Generate(Standard()), kept);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R4")]
    public void Changed_numbers_change_the_tables()
    {
        var source = Standard();
        source.Rules.Variants[4].SlotsPerSubject = 4;
        source.Rules.Timers.WritingSeconds.Default = 300;
        source.Rules.Timers.GallerySecondsPerBoard = 30;
        source.Rules.Choice.Percent.Default = 75;
        source.Rules.Choice.Percent.Min = 30;
        source.Rules.Choice.Percent.Max = 90;
        source.Rules.Choice.WholeHandBelow = 3;
        var tables = Tables.Generate(source);
        Assert.Contains("condition: players == 6,\n   response: variant == Standard and slotsPerSubject == 4 and authorsPerSubject == 5 and cardsWritten == 20 and cardsReceived == 20}", tables);
        Assert.Contains("TABLE-19-players-6, source: IKI-19 allocation table, condition: players == 6, response: slotsPerSubject == 4 and cardsWritten == 20 and cardsReceived == 20}", tables);
        Assert.Contains("writingSeconds == 300 and buildingSeconds == 180 and votingSeconds == ite(variant == LargeGroup, 30, 45)", tables);
        Assert.Contains("not (departures and hand < 3),\n   response: limit == (hand * 75 + 99) div 100}", tables);
        Assert.Contains("response: limit * 100 >= hand * 30 and limit * 100 <= hand * 90 + 99}", tables);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R5")]
    public void Two_rows_for_six_players_are_both_written_for_the_validator_to_find()
    {
        var source = Standard();
        source.Rules.Variants.Insert(5, new PlayerRow { From = 6, To = 6, Variant = "Standard", SlotsPerSubject = 2, AuthorsPerSubject = 5, VotesPerCategory = 1 });
        var tables = Tables.Generate(source);
        Assert.Contains("condition: players == 6,\n   response: variant == Standard and slotsPerSubject == 3 and", tables);
        Assert.Contains("condition: players == 6,\n   response: variant == Standard and slotsPerSubject == 2 and", tables);
    }

    [Theory]
    [Trait("Requirement", "IKI-50-R10")]
    [InlineData("points: {perCircle: 1, perVote: 2}", "points: {perCircle: 1 + 1, perVote: 2}")]
    [InlineData("points: {perCircle: 1, perVote: 2}", "points: {perCircle: one, perVote: 2}")]
    [InlineData("showAuthors: true", "showAuthors: true\n  script: \"players * 2\"")]
    [InlineData("version: 1", "version: 0")]
    [InlineData("id: standard", "id: Standard Rules")]
    public void A_source_with_an_expression_or_an_unknown_name_is_refused(string from, string to)
    {
        var text = File.ReadAllText(StandardFile);
        Assert.Contains(from, text);
        Assert.Throws<FormatException>(() => RuleSource.Read(text.Replace(from, to)));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R5")]
    public void A_rule_set_is_published_only_when_the_validator_passed_with_approved_records()
    {
        foreach (var refused in new[] { Passed with { Passed = false }, Passed with { Provisional = true }, Passed with { BaseHash = "" } })
        {
            var said = Said(() => Program.Publish(Standard(), refused, _folder, null), out var exit);
            Assert.Equal(1, exit);
            Assert.StartsWith("NOT PUBLISHED", said);
            Assert.Empty(Directory.GetFiles(_folder));
        }
        Said(() => Program.Publish(Standard(), Passed, _folder, null), out var done);
        Assert.Equal(0, done);
        var document = JsonNode.Parse(File.ReadAllText(Path.Combine(_folder, "standard.v1.json")))!;
        Assert.Equal("standard", document["id"]!.GetValue<string>());
        Assert.Equal(1, document["version"]!.GetValue<int>());
        Assert.Equal(2, document["rules"]!["points"]!["perVote"]!.GetValue<int>());
        Assert.Equal(8, document["rules"]!["variants"]!.AsArray().Count);
        Assert.True(document["validation"]!["passed"]!.GetValue<bool>());
        Assert.Equal(Passed.BaseHash, document["validation"]!["baseHash"]!.GetValue<string>());
        Assert.Equal(Document.RulesHash(document["id"]!, document["version"]!, document["rules"]!), document["validation"]!["rulesHash"]!.GetValue<string>());
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R3")]
    public void A_published_version_cannot_be_given_other_values()
    {
        Said(() => Program.Publish(Standard(), Passed, _folder, null), out _);
        var first = File.ReadAllText(Path.Combine(_folder, "standard.v1.json"));

        var changed = Standard();
        changed.Rules.Points.PerCircle = 2;
        var said = Said(() => Program.Publish(changed, Passed, _folder, null), out var exit);
        Assert.Equal(1, exit);
        Assert.Contains("already published with other values", said);
        Assert.Equal(first, File.ReadAllText(Path.Combine(_folder, "standard.v1.json")));

        // The same values may be stamped again, when the requirements have changed and the validator has run again.
        Said(() => Program.Publish(Standard(), Passed with { BaseHash = "ffff0000ffff0000" }, _folder, null), out var again);
        Assert.Equal(0, again);

        changed.Version = 2;
        Said(() => Program.Publish(changed, Passed, _folder, null), out var next);
        Assert.Equal(0, next);
        Assert.True(File.Exists(Path.Combine(_folder, "standard.v2.json")));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R4")]
    public void The_check_finds_tables_a_document_or_a_client_copy_that_the_source_does_not_give()
    {
        var tables = Path.Combine(_folder, "rules.yaml");
        var web = Path.Combine(_folder, "standardRules.ts");
        var said = Said(() => Program.Check(Standard(), tables, _folder, web), out var exit);
        Assert.Equal(1, exit);
        Assert.Equal(3, said.Split('\n').Count(line => line.StartsWith("FAILED", StringComparison.Ordinal)));

        File.WriteAllText(tables, Tables.Generate(Standard()));
        Said(() => Program.Publish(Standard(), Passed, _folder, web), out _);
        Said(() => Program.Check(Standard(), tables, _folder, web), out exit);
        Assert.Equal(0, exit);

        var changed = Standard();
        changed.Rules.Points.PerVote = 3;
        said = Said(() => Program.Check(changed, tables, _folder, web), out exit);
        Assert.Equal(1, exit);
        Assert.Contains("holds other values than the rule source", said);
        Assert.Contains("standardRules.ts is not what the rule source gives", said);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R4")]
    public void What_is_published_in_the_repository_is_what_the_standard_source_gives()
    {
        var root = Repository();
        Said(() => Program.Check(Standard(), Path.Combine(root, "verification", "spec", "rules.yaml"), Path.Combine(root, "rules", "published"),
            Path.Combine(root, "web", "src", "domain", "match", "standardRules.ts")), out var exit);
        Assert.Equal(0, exit);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R8")]
    public void The_client_copy_names_the_rule_set_and_holds_its_values()
    {
        var copy = Document.WriteForClient(Standard());
        Assert.StartsWith("// The standard rule set, version 1 (IKI-50). Generated", copy);
        Assert.Contains("export const standardRules: RuleValues = {\n  \"id\": \"standard\",\n  \"version\": 1,\n  \"name\": \"Standard rules\",\n  \"variants\": [", copy);
        Assert.Contains("\"perVote\": 2", copy);
    }
}
