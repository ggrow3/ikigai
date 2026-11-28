using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;

namespace Ikigai.RuleSets.Tests;

/// <summary>
/// The check that a published rule set was stamped under the base hash of today (IKI-50-R16). The base hash is the
/// validator's: SHA-256 over vocabulary.yaml, rules.yaml, requirements.yaml and exclusions.yaml, in that order.
/// </summary>
public class StaleStampTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("ikigai-stamp-").FullName;
    private readonly string _spec;
    private readonly string _published;
    private readonly string _tables;

    public StaleStampTests()
    {
        _spec = Directory.CreateDirectory(Path.Combine(_folder, "spec")).FullName;
        _published = Directory.CreateDirectory(Path.Combine(_folder, "published")).FullName;
        _tables = Path.Combine(_spec, "rules.yaml");
        File.WriteAllText(Path.Combine(_spec, "vocabulary.yaml"), "symbols: []\n");
        File.WriteAllText(_tables, Tables.Generate(Standard()));
        File.WriteAllText(Path.Combine(_spec, "requirements.yaml"), "- {id: IKI-1-R1, status: approved}\n");
        File.WriteAllText(Path.Combine(_spec, "exclusions.yaml"), "[]\n");
    }

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    private static string Repository([CallerFilePath] string here = "") => Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "..", "..", ".."));
    private static Source Standard() => RuleSource.Read(File.ReadAllText(Path.Combine(Repository(), "rules", "standard.yaml")));
    private static string Sha(string text) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));

    private static string Said(Func<int> run, out int exit)
    {
        var before = Console.Out;
        using var heard = new StringWriter();
        Console.SetOut(heard);
        try { exit = run(); }
        finally { Console.SetOut(before); }
        return heard.ToString();
    }

    private Validation PassedNow(Source source) => new(true, false, Document.BaseHash(_spec, source), "Z3 4.12.2.0");

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void The_base_hash_is_the_hash_of_the_four_spec_files_with_the_tables_of_the_rule_source()
    {
        File.WriteAllText(Path.Combine(_spec, "vocabulary.yaml"), "symbols: []\r\n# a note\r\n");
        var expected = Sha("symbols: []\n# a note\n" + Tables.Generate(Standard()) + "- {id: IKI-1-R1, status: approved}\n" + "[]\n");
        Assert.Equal(expected, Document.BaseHash(_spec, Standard()));

        // Another rule set is validated with its own tables in place of the standard ones, so its base hash differs.
        var house = Standard();
        house.Rules.Variants[4].SlotsPerSubject = 4;
        Assert.NotEqual(expected, Document.BaseHash(_spec, house));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void The_check_passes_while_the_stamp_names_the_base_hash_of_today()
    {
        Said(() => Program.Publish(Standard(), PassedNow(Standard()), _published, null), out _);
        var said = Said(() => Program.Check(Standard(), _tables, _published, null, _spec), out var exit);
        Assert.Equal(0, exit);
        Assert.DoesNotContain("FAILED", said);
    }

    [Theory]
    [Trait("Requirement", "IKI-50-R16")]
    [InlineData("requirements.yaml", "- {id: IKI-1-R1, status: approved}\n- {id: IKI-1-R2, status: approved}\n")]
    [InlineData("requirements.yaml", "- {id: IKI-1-R1, status: draft}\n")]
    [InlineData("vocabulary.yaml", "symbols: [{name: players, type: int}]\n")]
    [InlineData("exclusions.yaml", "- {a: IKI-1-R1, b: IKI-1-R2}\n")]
    public void The_check_fails_once_a_file_the_validator_reads_has_changed(string file, string changed)
    {
        Said(() => Program.Publish(Standard(), PassedNow(Standard()), _published, null), out _);
        File.WriteAllText(Path.Combine(_spec, file), changed);

        var said = Said(() => Program.Check(Standard(), _tables, _published, null, _spec), out var exit);
        Assert.Equal(1, exit);
        Assert.Contains("FAILED", said);
        Assert.Contains("standard.v1.json was stamped under another base hash", said);
        Assert.Contains("rules.ps1", said);

        // Validating and publishing again, with the same values, puts it right.
        Said(() => Program.Publish(Standard(), PassedNow(Standard()), _published, null), out _);
        Said(() => Program.Check(Standard(), _tables, _published, null, _spec), out exit);
        Assert.Equal(0, exit);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void A_change_of_line_endings_alone_does_not_make_a_stamp_stale()
    {
        Said(() => Program.Publish(Standard(), PassedNow(Standard()), _published, null), out _);
        foreach (var file in Directory.GetFiles(_spec)) File.WriteAllText(file, File.ReadAllText(file).Replace("\n", "\r\n"));
        Said(() => Program.Check(Standard(), _tables, _published, null, _spec), out var exit);
        Assert.Equal(0, exit);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void The_check_fails_and_does_not_stop_when_a_spec_file_is_missing()
    {
        Said(() => Program.Publish(Standard(), PassedNow(Standard()), _published, null), out _);
        File.Delete(Path.Combine(_spec, "exclusions.yaml"));
        var said = Said(() => Program.Check(Standard(), _tables, _published, null, _spec), out var exit);
        Assert.Equal(1, exit);
        Assert.Contains("FAILED", said);
        Assert.Contains("exclusions.yaml", said);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void The_check_without_a_spec_folder_does_not_look_at_the_base_hash()
    {
        Said(() => Program.Publish(Standard(), new Validation(true, false, "an-older-base-hash", "Z3 4.12.2.0"), _published, null), out _);
        Said(() => Program.Check(Standard(), _tables, _published, null), out var exit);
        Assert.Equal(0, exit);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void The_standard_rule_set_in_the_repository_is_stamped_with_the_base_hash_of_today()
    {
        var root = Repository();
        var said = Said(() => Program.Check(Standard(), Path.Combine(root, "verification", "spec", "rules.yaml"), Path.Combine(root, "rules", "published"),
            Path.Combine(root, "web", "src", "domain", "match", "standardRules.ts"), Path.Combine(root, "verification", "spec")), out var exit);
        Assert.True(exit == 0, said);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R16")]
    public void The_command_line_check_takes_the_spec_folder()
    {
        var source = Path.Combine(Repository(), "rules", "standard.yaml");
        Said(() => Program.Publish(Standard(), PassedNow(Standard()), _published, null), out _);
        Said(() => Program.Main(["check", "--source", source, "--tables", _tables, "--out", _published, "--spec", _spec]), out var exit);
        Assert.Equal(0, exit);

        File.AppendAllText(Path.Combine(_spec, "requirements.yaml"), "- {id: IKI-1-R2, status: approved}\n");
        var said = Said(() => Program.Main(["check", "--source", source, "--tables", _tables, "--out", _published, "--spec", _spec]), out exit);
        Assert.Equal(1, exit);
        Assert.Contains("stamped under another base hash", said);
    }
}
