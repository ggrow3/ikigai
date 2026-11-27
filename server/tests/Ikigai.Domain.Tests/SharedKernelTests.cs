// Requirements: IKI-8-R1, IKI-8-R3, IKI-5-R7, IKI-25-R5, IKI-28-R5, IKI-34-R5, IKI-34-R11, IKI-34-R3
using System.Text.Json;
using System.Xml.Linq;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Tests;

public class SharedKernelTests
{
    private static string RepositoryFile(params string[] parts)
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder is not null && !Directory.Exists(Path.Combine(folder.FullName, "specs"))) folder = folder.Parent;
        return Path.Combine([folder!.FullName, .. parts]);
    }

    private static JsonElement SharedCases() =>
        JsonDocument.Parse(File.ReadAllText(RepositoryFile("shared", "rule-cases.json"))).RootElement;

    private static Circle Parse(string name) => Enum.Parse<Circle>(name, ignoreCase: true);

    [Fact]
    [Trait("Requirement", "IKI-34-R11")]
    public void Regions_match_the_cases_shared_with_the_client()
    {
        var cases = SharedCases().GetProperty("regions").EnumerateArray().ToList();
        Assert.Equal(15, cases.Count);
        foreach (var item in cases)
        {
            var set = CircleSet.Of(item.GetProperty("circles").EnumerateArray().Select(c => Parse(c.GetString()!)));
            Assert.Equal(item.GetProperty("key").GetString(), set.Key);
            Assert.Equal(item.GetProperty("name").GetString(), Region.From(set).Name);
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-34-R11")]
    public void Card_text_is_cleaned_as_in_the_cases_shared_with_the_client()
    {
        foreach (var item in SharedCases().GetProperty("cardText").EnumerateArray())
        {
            var raw = item.GetProperty("raw").GetString()!;
            var expected = item.GetProperty("clean").GetString();
            Assert.Equal(expected is not null, CardText.TryCreate(raw, out var text));
            Assert.Equal(expected, text?.Value);
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-34-R5")]
    public void A_circle_set_is_never_empty_keeps_the_fixed_order_and_compares_by_value()
    {
        Assert.Throws<ArgumentException>(() => CircleSet.Of([]));
        var set = CircleSet.Of([Circle.Paid, Circle.Love, Circle.Paid]);
        Assert.Equal([Circle.Love, Circle.Paid], set.Circles);
        Assert.Equal("love+paid", set.Key);
        Assert.Equal(2, set.Count);
        Assert.True(set.Contains(Circle.Paid));
        Assert.False(set.Contains(Circle.Good));
        Assert.Equal(CircleSet.Of([Circle.Love, Circle.Paid]), set);
        Assert.NotEqual(CircleSet.Of([Circle.Love]), set);
    }

    [Fact]
    [Trait("Requirement", "IKI-8-R3")]
    public void A_region_knows_ikigai_and_the_opposite_pairs()
    {
        Assert.True(Region.From(CircleSet.Of([Circle.Love, Circle.Good, Circle.Needs, Circle.Paid])).IsIkigai);
        Assert.True(Region.From(CircleSet.Of([Circle.Love, Circle.Paid])).IsOppositePair);
        Assert.True(Region.From(CircleSet.Of([Circle.Good, Circle.Needs])).IsOppositePair);
        var passion = Region.From(CircleSet.Of([Circle.Love, Circle.Good]));
        Assert.False(passion.IsIkigai || passion.IsOppositePair);
        Assert.Equal("You love it and you are good at it.", passion.Note);
    }

    [Fact]
    [Trait("Requirement", "IKI-25-R5")]
    public void Card_text_loses_control_characters_and_cannot_be_made_invalid()
    {
        Assert.Equal("ab c", CardText.Create("a\u0000b\u0007 c").Value);
        Assert.Throws<ArgumentException>(() => CardText.Create(new string('x', 81)));
        Assert.Throws<ArgumentException>(() => CardText.Create(" \t "));
        Assert.Equal(CardText.Create(" same "), CardText.Create("same"));
    }

    [Fact]
    [Trait("Requirement", "IKI-34-R3")]
    public void The_domain_project_references_no_project_and_no_package()
    {
        var project = XDocument.Load(RepositoryFile("server", "src", "Ikigai.Domain", "Ikigai.Domain.csproj"));
        Assert.Empty(project.Descendants("ProjectReference"));
        Assert.Empty(project.Descendants("PackageReference"));
        Assert.Empty(project.Descendants("FrameworkReference"));
        var referenced = typeof(CircleSet).Assembly.GetReferencedAssemblies().Select(a => a.Name!).ToList();
        Assert.DoesNotContain(referenced, name => name.StartsWith("Ikigai.", StringComparison.Ordinal) || name.StartsWith("Microsoft.AspNetCore", StringComparison.Ordinal));
    }

    [Fact]
    [Trait("Requirement", "IKI-34-R3")]
    public void The_application_project_references_the_domain_only()
    {
        var project = XDocument.Load(RepositoryFile("server", "src", "Ikigai.Application", "Ikigai.Application.csproj"));
        var references = project.Descendants("ProjectReference").Select(r => r.Attribute("Include")!.Value).ToList();
        Assert.Single(references);
        Assert.EndsWith("Ikigai.Domain.csproj", references[0]);
        Assert.Empty(project.Descendants("PackageReference"));
    }
}
