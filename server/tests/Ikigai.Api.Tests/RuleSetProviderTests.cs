// Requirements: IKI-50-R3, IKI-50-R5, IKI-50-R6, IKI-50-R7, IKI-50-R8, IKI-50-R10, IKI-47-R21
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Infrastructure;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;

namespace Ikigai.Api.Tests;

/// <summary>Rule set documents for the tests, made from the standard one that is built into the server.</summary>
public static class RuleDocuments
{
    public static JsonObject Standard() => JsonNode.Parse(ShippedRules.Documents.Single(d => d.Key.EndsWith("standard.v1.json", StringComparison.Ordinal)).Value)!.AsObject();

    /// <summary>A changed copy with the stamp the publishing step would give it once the validator had passed.</summary>
    public static string Stamped(Action<JsonObject> change)
    {
        var document = Standard();
        change(document);
        document["validation"]!["rulesHash"] = ValidatedRuleSetProvider.RulesHash(document);
        return document.ToJsonString();
    }

    /// <summary>A changed copy that keeps the stamp of the standard document: its values are not the ones that passed.</summary>
    public static string Changed(Action<JsonObject> change)
    {
        var document = Standard();
        change(document);
        return document.ToJsonString();
    }

    public static string NextVersion(int perCircle = 2, int version = 2) => Stamped(document =>
    {
        document["version"] = version;
        document["rules"]!["points"]!["perCircle"] = perCircle;
    });
}

public sealed class RuleSetProviderTests : IDisposable
{
    private readonly TestClock _clock = new();
    private readonly string _folder = Directory.CreateTempSubdirectory("ikigai-rule-sets-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    private static PlayerId P(int seat) => new($"p{seat}");
    private static DisplayName Name(string raw) => DisplayName.TryCreate(raw, out var name) ? name : throw new ArgumentException(raw);
    private static RoomCode Code(string raw = "K7QXM") => RoomCode.TryCreate(raw, out var code) ? code : throw new ArgumentException(raw);
    private void Put(string file, string text) => File.WriteAllText(Path.Combine(_folder, file), text);

    private Room Lobby(IRuleSets sets, string code = "K7QXM")
    {
        var room = Room.Create(Code(code), P(0), Name("Ana"), _clock.Now, sets);
        Assert.Null(room.Seat(P(1), Name("Ben"), _clock.Now));
        Assert.Null(room.Seat(P(2), Name("Cy"), _clock.Now));
        return room;
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R5")]
    public void The_standard_rule_set_built_into_the_server_carries_a_stamp_that_belongs_to_its_values()
    {
        var provider = new ValidatedRuleSetProvider();
        Assert.Empty(provider.Refused);
        Assert.Equal(("standard", 1), (provider.Current.Id, provider.Current.Version));
        Assert.Same(provider.Current, provider.Find("standard", 1));
        Assert.Null(provider.Find("standard", 2));

        var stamp = RuleDocuments.Standard()["validation"]!;
        Assert.True(stamp["passed"]!.GetValue<bool>());
        Assert.Equal(64, stamp["baseHash"]!.GetValue<string>().Length);
        Assert.Equal(ValidatedRuleSetProvider.RulesHash(RuleDocuments.Standard()), stamp["rulesHash"]!.GetValue<string>());
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R5")]
    public void A_document_the_validator_passed_is_loaded_from_the_folder_and_becomes_the_one_in_use()
    {
        var provider = new ValidatedRuleSetProvider(_folder);
        Assert.Equal(1, provider.Current.Version);

        Put("standard.v2.json", RuleDocuments.NextVersion(perCircle: 2));
        provider.Refresh();
        Assert.Empty(provider.Refused);
        Assert.Equal(2, provider.Current.Version);
        Assert.Equal(2, provider.Current.PointsPerCircle);
        Assert.Equal(1, provider.Find("standard", 1)!.PointsPerCircle);
        Assert.Equal([1, 2], provider.Sets.Select(s => s.Version));
    }

    public static TheoryData<string, string, string> DocumentsThatHaveNotPassed() => new()
    {
        { "no stamp", RuleDocuments.Changed(d => { d["version"] = 2; d.Remove("validation"); }), "carries no stamp" },
        { "the validator failed", RuleDocuments.Stamped(d => { d["version"] = 2; d["validation"]!["passed"] = false; }), "did not pass" },
        { "passed is a word", RuleDocuments.Stamped(d => { d["version"] = 2; d["validation"]!["passed"] = "true"; }), "did not pass" },
        { "no base hash", RuleDocuments.Stamped(d => { d["version"] = 2; d["validation"]!["baseHash"] = ""; }), "no base hash" },
        { "a value changed after stamping", RuleDocuments.Changed(d => { d["version"] = 2; d["rules"]!["points"]!["perCircle"] = 2; }), "changed after it was stamped" },
        { "the version changed after stamping", RuleDocuments.Changed(d => d["version"] = 2), "changed after it was stamped" },
        { "an expression for a number", RuleDocuments.Stamped(d => { d["version"] = 2; d["rules"]!["points"]!["perCircle"] = "circles * 2"; }), "cannot be read" },
        { "a name the document does not have", RuleDocuments.Stamped(d => { d["version"] = 2; d["rules"]!["bonus"] = 5; }), "cannot be read" },
        { "values that cannot make a game", RuleDocuments.Stamped(d => { d["version"] = 2; d["rules"]!["variants"]![4]!["from"] = 5; d["rules"]!["variants"]![4]!["to"] = 5; d["rules"]!["variants"]![4]!["authorsPerSubject"] = 4; }), "two rows" },
        { "not JSON", "players => players * 2", "cannot be read" },
        { "the same version with other values", RuleDocuments.Stamped(d => d["rules"]!["points"]!["perCircle"] = 2), "already loaded with other values" },
    };

    [Theory]
    [Trait("Requirement", "IKI-50-R5")]
    [Trait("Requirement", "IKI-50-R3")]
    [Trait("Requirement", "IKI-50-R10")]
    [MemberData(nameof(DocumentsThatHaveNotPassed))]
    public void A_document_that_has_not_passed_is_refused_and_the_server_keeps_the_rule_set_it_had(string what, string document, string why)
    {
        var provider = new ValidatedRuleSetProvider(_folder);
        Put("next.json", document);
        provider.Refresh();
        var refused = Assert.Single(provider.Refused);
        Assert.Equal("next.json", refused.Document);
        Assert.True(refused.Reason.Contains(why, StringComparison.Ordinal), $"{what}: {refused.Reason}");
        Assert.Equal(("standard", 1, 1), (provider.Current.Id, provider.Current.Version, provider.Current.PointsPerCircle));
        Assert.Single(provider.Sets);

        // A server that starts with the refused document in its folder plays under the built-in rule set.
        var started = new ValidatedRuleSetProvider(_folder);
        Assert.Single(started.Refused);
        Assert.Equal(1, started.Current.Version);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R5")]
    public void A_refused_document_does_not_take_away_a_version_that_passed_before()
    {
        var provider = new ValidatedRuleSetProvider(_folder);
        Put("standard.v2.json", RuleDocuments.NextVersion(perCircle: 2));
        provider.Refresh();
        Put("standard.v2.json", RuleDocuments.NextVersion(perCircle: 4));
        Put("standard.v3.json", RuleDocuments.Changed(d => d["version"] = 3));
        provider.Refresh();
        Assert.Equal(2, provider.Refused.Count);
        Assert.Equal((2, 2), (provider.Current.Version, provider.Current.PointsPerCircle));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R7")]
    public async Task A_stored_match_goes_on_under_its_version_after_a_new_one_is_published()
    {
        var provider = new ValidatedRuleSetProvider(_folder);
        var rooms = new DocumentRoomRepository(new MemoryDocumentStore(_clock), provider);
        var room = Lobby(provider);
        Assert.Null(room.StartMatch(P(0), _clock.Now));
        Assert.True(await rooms.Add(room));

        Put("standard.v2.json", RuleDocuments.NextVersion(perCircle: 2));
        provider.Refresh();

        var loaded = (await rooms.Get(Code()))!;
        Assert.Equal((1, 1), (loaded.Rules.Version, loaded.Rules.PointsPerCircle));
        Assert.Equal(1, ViewBuilder.SnapshotFor(loaded, P(1), _clock.Now).Rules!.Version);

        // A room made now, and a match started in it, are under version 2 (IKI-50-R6).
        var next = Lobby(provider, "M3NPQ");
        Assert.Equal(2, next.Rules.Version);
        Assert.Null(next.StartMatch(P(0), _clock.Now));
        Assert.True(await rooms.Add(next));
        var stored = (await rooms.Get(Code("M3NPQ")))!;
        Assert.Equal((2, 2), (stored.Rules.Version, stored.Rules.PointsPerCircle));
        Assert.Equal(("standard", 2), (stored.ToState().RuleSetId, stored.ToState().RuleSetVersion));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R8")]
    public void The_snapshot_carries_the_rule_values_of_the_room()
    {
        var rules = ViewBuilder.SnapshotFor(Lobby(new ValidatedRuleSetProvider()), P(1), _clock.Now).Rules!;
        Assert.Equal(("standard", 1, "Standard rules"), (rules.Id, rules.Version, rules.Name));
        Assert.Equal(new PointsDto(1, 2), rules.Points);
        Assert.Equal(new LimitsDto(360, 180, 600), rules.Timers.WritingSeconds);
        Assert.Equal(new LimitsDto(180, 120, 300), rules.Timers.BuildingSeconds);
        Assert.Equal(new LimitsDto(45, 20, 90), rules.Timers.VotingSeconds);
        Assert.Equal((20, 300, 15), (rules.Timers.GallerySecondsPerBoard, rules.Timers.GallerySecondsCap, rules.Timers.RevealSecondsPerBoard));
        Assert.Equal(new ChoiceDto(new LimitsDto(50, 25, 100), 4), rules.Choice);
        Assert.True(rules.ShowAuthors);
        Assert.Equal(8, rules.Variants.Length);
        Assert.Equal(new PlayerRowDto(2, 2, "Duo", 8, 1, 1), rules.Variants[0]);
        Assert.Equal(new PlayerRowDto(9, 16, "LargeGroup", 3, 4, 3), rules.Variants[^1]);
    }

    [Fact]
    [Trait("Requirement", "IKI-47-R21")]
    public void No_deployed_project_references_Z3()
    {
        foreach (var assembly in new[] { typeof(Room).Assembly, typeof(ViewBuilder).Assembly, typeof(ValidatedRuleSetProvider).Assembly, typeof(Program).Assembly })
            Assert.DoesNotContain(assembly.GetReferencedAssemblies(), a => a.Name!.Contains("Z3", StringComparison.OrdinalIgnoreCase));
    }
}

/// <summary>A whole server whose folder holds a second version of the standard rules: 2 points for each circle.</summary>
public sealed class RuleSetHubTests : IClassFixture<WebApplicationFactory<Program>>, IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("ikigai-rule-sets-").FullName;
    private readonly WebApplicationFactory<Program> _factory;

    public RuleSetHubTests(WebApplicationFactory<Program> factory)
    {
        File.WriteAllText(Path.Combine(_folder, "standard.v2.json"), RuleDocuments.NextVersion(perCircle: 2));
        _factory = factory.WithWebHostBuilder(host => host.UseSetting("environment", "Development").UseSetting("RuleSets:Folder", _folder));
    }

    public void Dispose()
    {
        _factory.Dispose();
        Directory.Delete(_folder, recursive: true);
    }

    private async Task<TestPlayer> Connect()
    {
        var identity = await (await _factory.CreateClient().PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>();
        var connection = new HubConnectionBuilder()
            .WithUrl("http://localhost/hubs/match", options =>
            {
                options.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
                options.AccessTokenProvider = () => Task.FromResult<string?>(identity!.Token);
            })
            .Build();
        var player = new TestPlayer(connection, identity!.PlayerId);
        player.Listen();
        await connection.StartAsync();
        return player;
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R8")]
    [Trait("Requirement", "IKI-50-R2")]
    public async Task A_player_is_sent_the_rule_values_of_the_rule_set_the_server_has_loaded()
    {
        await using var host = await Connect();
        var created = await host.Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana");
        Assert.True(created.Ok);
        var rules = (await host.Latest("RoomSnapshot")).GetProperty("snapshot").GetProperty("rules");
        Assert.Equal("standard", rules.GetProperty("id").GetString());
        Assert.Equal(2, rules.GetProperty("version").GetInt32());
        Assert.Equal(2, rules.GetProperty("points").GetProperty("perCircle").GetInt32());
        Assert.Equal(2, rules.GetProperty("points").GetProperty("perVote").GetInt32());
        Assert.Equal(600, rules.GetProperty("timers").GetProperty("writingSeconds").GetProperty("max").GetInt32());
        Assert.Equal("Duo", rules.GetProperty("variants")[0].GetProperty("variant").GetString());
        Assert.Equal(JsonValueKind.True, rules.GetProperty("showAuthors").ValueKind);
    }
}
