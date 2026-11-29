// Requirements: IKI-15-R1, IKI-15-R5, IKI-15-R6, IKI-15-R12, IKI-16-R3, IKI-16-R4, IKI-16-R5, IKI-16-R6, IKI-25-R1, IKI-25-R3, IKI-25-R4,
// IKI-25-R7, IKI-28-R3, IKI-33-R1, IKI-33-R3, IKI-33-R5, IKI-17-R6, IKI-18-R6
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Ikigai.Application;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;

namespace Ikigai.Api.Tests;

/// <summary>One player's connection in a test: it keeps every event it is sent, as JSON, with the event's name.</summary>
public sealed class TestPlayer(HubConnection connection, string playerId) : IAsyncDisposable
{
    private static readonly string[] EventNames =
    [
        "RoomSnapshot", "PlayerJoined", "PlayerLeft", "PlayerConnectionChanged", "HostChanged", "SettingsChanged", "PhaseChanged", "SlotsAssigned",
        "ProgressChanged", "HandDealt", "VotingBoardShown", "VoteProgressChanged", "BoardRevealed", "CardRemoved", "ScoresPublished", "RoomClosed",
    ];

    private readonly List<(string Name, JsonElement Payload)> _events = [];

    public string PlayerId { get; } = playerId;
    public HubConnection Hub { get; } = connection;

    public List<(string Name, JsonElement Payload)> Events
    {
        get { lock (_events) return [.. _events]; }
    }

    public void Listen()
    {
        foreach (var name in EventNames)
            Hub.On<JsonElement>(name, payload => { lock (_events) _events.Add((name, payload)); });
    }

    /// <summary>The latest event of a name, waiting a moment for it to arrive.</summary>
    public async Task<JsonElement> Latest(string name, Func<JsonElement, bool>? where = null)
    {
        for (var tries = 0; tries < 200; tries++)
        {
            var found = Events.Where(e => e.Name == name && (where is null || where(e.Payload))).ToList();
            if (found.Count > 0) return found[^1].Payload;
            await Task.Delay(25);
        }
        throw new TimeoutException($"No {name} event arrived for {PlayerId}.");
    }

    public string Phase => Events.Where(e => e.Name is "PhaseChanged").Select(e => e.Payload.GetProperty("phase").GetString()!).LastOrDefault() ?? "Lobby";

    private readonly Queue<DateTime> _sent = new();

    /// <summary>Sends a command, no faster than a person could: under the 10 a second the server allows (IKI-25-R7).</summary>
    public async Task<CommandResult> Send(string method, params object?[] args)
    {
        while (_sent.Count > 0 && DateTime.UtcNow - _sent.Peek() > TimeSpan.FromMilliseconds(1100)) _sent.Dequeue();
        if (_sent.Count >= 8) await Task.Delay(TimeSpan.FromMilliseconds(1100) - (DateTime.UtcNow - _sent.Peek()));
        _sent.Enqueue(DateTime.UtcNow);
        return await Burst(method, args);
    }

    /// <summary>Sends a command at once, however many went before.</summary>
    public Task<CommandResult> Burst(string method, params object?[] args) => Hub.InvokeCoreAsync<CommandResult>(method, args);

    public ValueTask DisposeAsync() => Hub.DisposeAsync();
}

public class MatchHubTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public MatchHubTests(WebApplicationFactory<Program> factory) => _factory = factory.WithWebHostBuilder(host => host.UseSetting("environment", "Development"));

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

    /// <summary>A room with a host and guests, all seated.</summary>
    private async Task<(string Code, List<TestPlayer> Players)> Room(int players)
    {
        var names = new[] { "Ana", "Ben", "Cy", "Di" };
        var seated = new List<TestPlayer> { await Connect() };
        var created = await seated[0].Hub.InvokeAsync<RoomResult>("CreateRoom", names[0]);
        Assert.True(created.Ok);
        for (var seat = 1; seat < players; seat++)
        {
            var guest = await Connect();
            Assert.True((await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, names[seat])).Ok);
            seated.Add(guest);
        }
        return (created.RoomCode!, seated);
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R1")]
    public async Task The_server_answers_the_health_check()
    {
        var response = await _factory.CreateClient().GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R1")]
    public async Task A_new_identity_is_a_player_and_a_token_that_says_who_they_are()
    {
        var client = _factory.CreateClient();
        var first = await (await client.PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>();
        var second = await (await client.PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>();
        Assert.NotEqual(first!.PlayerId, second!.PlayerId);
        Assert.True(first.ExpiresAt > DateTimeOffset.UtcNow.AddDays(179));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", first.Token);
        var known = await client.GetFromJsonAsync<IdentityResponse>("/api/identity");
        Assert.Equal(first.PlayerId, known!.PlayerId);
        // The token is still good for a long time, so no new one is given (IKI-33-R4).
        Assert.Null(known.Token);
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R5")]
    public async Task A_missing_or_tampered_token_is_refused_with_401()
    {
        var client = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/identity")).StatusCode);
        var identity = await (await client.PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>();
        var parts = identity!.Token!.Split('.');
        var tampered = $"{parts[0]}.{parts[1]}.{new string(parts[2].Reverse().ToArray())}";
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tampered);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/identity")).StatusCode);

        var connection = new HubConnectionBuilder().WithUrl("http://localhost/hubs/match", options =>
        {
            options.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
            options.Transports = HttpTransportType.LongPolling;
        }).Build();
        await Assert.ThrowsAnyAsync<Exception>(() => connection.StartAsync());
    }

    [Fact]
    [Trait("Requirement", "IKI-16-R5")]
    public async Task Creating_and_joining_send_each_player_a_snapshot_made_for_them()
    {
        var (code, players) = await Room(3);
        for (var seat = 0; seat < 3; seat++)
        {
            var snapshot = (await players[seat].Latest("RoomSnapshot")).GetProperty("snapshot");
            Assert.Equal(code, snapshot.GetProperty("roomCode").GetString());
            Assert.Equal(players[seat].PlayerId, snapshot.GetProperty("viewerId").GetString());
            Assert.Equal(players[0].PlayerId, snapshot.GetProperty("hostId").GetString());
            Assert.Equal("Lobby", snapshot.GetProperty("phase").GetString());
            Assert.Equal(seat + 1, snapshot.GetProperty("players").GetArrayLength());
        }
        // The host hears each guest arrive, one version at a time (IKI-16-R6).
        await players[0].Latest("PlayerJoined", e => e.GetProperty("player").GetProperty("displayName").GetString() == "Cy");
        Assert.Equal([2, 3], players[0].Events.Where(e => e.Name == "PlayerJoined").Select(e => e.Payload.GetProperty("version").GetInt32()));
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-17-R6")]
    public async Task A_join_that_breaks_a_rule_is_refused_with_its_code_and_words()
    {
        var (code, players) = await Room(2);
        var guest = await Connect();
        var taken = await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", code.ToLowerInvariant(), "ben");
        Assert.Equal((false, "NameTaken"), (taken.Ok, taken.ErrorCode));
        Assert.False(string.IsNullOrEmpty(taken.Message));
        Assert.Equal("RoomNotFound", (await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", "ZZZZZ", "Cy")).ErrorCode);
        Assert.Equal("NameInvalid", (await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", code, "   ")).ErrorCode);
        Assert.Equal("RoomNotFound", (await guest.Send("StartMatch")).ErrorCode);
        await guest.DisposeAsync();
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-16-R4")]
    public async Task A_command_that_breaks_a_rule_is_refused_and_sends_no_event()
    {
        var (_, players) = await Room(3);
        await players[0].Latest("PlayerJoined", e => e.GetProperty("player").GetProperty("displayName").GetString() == "Cy");
        // Every event of the joins has arrived before the count: each player's own snapshot, and Cy's arrival at Ben's.
        foreach (var player in players) await player.Latest("RoomSnapshot");
        await players[1].Latest("PlayerJoined");
        var before = players.Select(p => p.Events.Count).ToList();
        var refused = await players[1].Send("StartMatch");
        Assert.Equal((false, "NotHost"), (refused.Ok, refused.ErrorCode));
        Assert.Equal("WrongPhase", (await players[1].Send("PlaceCard", "c1", new[] { "love" })).ErrorCode);
        await Task.Delay(100);
        Assert.Equal(before, players.Select(p => p.Events.Count));
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-28-R3")]
    public async Task Three_players_play_a_whole_match_and_nobody_is_sent_what_they_may_not_see()
    {
        var (_, players) = await Room(3);
        Assert.True((await players[0].Send("StartMatch")).Ok);

        // Writing: each author is sent their own 12 slots (IKI-15-R6), writes them all and says they are ready.
        foreach (var player in players)
        {
            var slots = (await player.Latest("SlotsAssigned")).GetProperty("slots");
            Assert.Equal(12, slots.GetArrayLength());
            foreach (var slot in slots.EnumerateArray())
                Assert.True((await player.Send("SaveSlot", slot.GetProperty("slotId").GetString(), $"Secret of {player.PlayerId} {slot.GetProperty("slotId").GetString()}")).Ok);
        }
        Assert.Equal("NotYourSlot", (await players[1].Send("SaveSlot", "s1", "Forged")).ErrorCode);
        foreach (var player in players)
        {
            Assert.True((await player.Send("SetReady", true)).Ok);
            await Task.Delay(120);
        }

        // Building: each player is dealt the cards about them, with no author on any (IKI-25-R3).
        foreach (var player in players)
        {
            var dealt = await player.Latest("HandDealt");
            Assert.Equal(12, dealt.GetProperty("cards").GetArrayLength());
            Assert.Equal(6, dealt.GetProperty("choiceLimit").GetInt32());
            var cards = dealt.GetProperty("cards").EnumerateArray().ToList();
            Assert.All(cards, card => Assert.Equal("", card.GetProperty("authorId").GetString()));
            Assert.All(cards, card => Assert.DoesNotContain(player.PlayerId, card.GetProperty("text").GetString()));
            foreach (var card in cards.Take(6))
                Assert.True((await player.Send("PlaceCard", card.GetProperty("cardId").GetString(), new[] { card.GetProperty("suggestedCircle").GetString(), "love" })).Ok);
            Assert.Equal("ChoiceLimitReached", (await player.Send("PlaceCard", cards[6].GetProperty("cardId").GetString(), new[] { "love" })).ErrorCode);
        }
        foreach (var player in players)
        {
            Assert.True((await player.Send("SubmitBoard")).Ok);
            await Task.Delay(120);
        }

        // Voting: three boards, one at a time. Nobody may vote for their own card.
        for (var board = 1; board <= 3; board++)
        {
            foreach (var player in players) await player.Latest("VotingBoardShown", e => e.GetProperty("board").GetProperty("boardNumber").GetInt32() == board);
            foreach (var player in players)
            {
                var shown = (await player.Latest("VotingBoardShown", e => e.GetProperty("board").GetProperty("boardNumber").GetInt32() == board)).GetProperty("board");
                var subject = shown.GetProperty("subjectId").GetString();
                var mine = shown.GetProperty("myCardIds").EnumerateArray().Select(c => c.GetString()).ToList();
                var cards = shown.GetProperty("cards").EnumerateArray().Select(c => c.GetProperty("cardId").GetString()).ToList();
                // A hand is dealt in a random order, so now and then all six cards a subject chose are by one author.
                // That author has no card to vote for on this board, and the server does not wait for them (IKI-21-R6):
                // the board may already have given way to the next, so nothing is asked of them here.
                var other = cards.FirstOrDefault(c => !mine.Contains(c));
                if (other is null) continue;
                if (mine.Count > 0) Assert.Equal("OwnCardVote", (await player.Send("CastVote", subject, "funniest", mine[0])).ErrorCode);
                Assert.True((await player.Send("CastVote", subject, "funniest", other)).Ok);
                Assert.True((await player.Send("CastVote", subject, "accurate", other)).Ok);
                await Task.Delay(120);
            }
        }

        // Up to here no message to anyone has named an author, another player's slot text or a tally (IKI-25-R3, IKI-25-R4).
        foreach (var player in players)
        {
            await player.Latest("BoardRevealed");
            var beforeReveal = player.Events.TakeWhile(e => e.Name != "BoardRevealed").ToList();
            var others = players.Where(p => p != player).Select(p => p.PlayerId).ToList();
            foreach (var (name, payload) in beforeReveal)
            {
                var json = payload.GetRawText();
                Assert.DoesNotContain("Votes\":", json.Replace("myVotes\":", "", StringComparison.Ordinal), StringComparison.Ordinal);
                if (name is "SlotsAssigned") Assert.All(others, other => Assert.DoesNotContain($"Secret of {other}", json, StringComparison.Ordinal));
                foreach (var author in AuthorIds(payload)) Assert.Equal("", author);
            }
        }

        // Reveal: every board in seat order, on every device, now with authors and votes.
        var first = (await players[1].Latest("BoardRevealed")).GetProperty("board");
        Assert.Equal(players[0].PlayerId, first.GetProperty("subjectId").GetString());
        Assert.All(first.GetProperty("cards").EnumerateArray(), card => Assert.NotEqual("", card.GetProperty("authorId").GetString()));
        Assert.Equal("NotHost", (await players[1].Send("NextReveal")).ErrorCode);
        for (var board = 0; board < 3; board++) Assert.True((await players[0].Send("NextReveal")).Ok);

        // Scores: the same leaderboard for everyone, each line adding up.
        foreach (var player in players)
        {
            var rows = (await player.Latest("ScoresPublished")).GetProperty("scores").GetProperty("leaderboard").EnumerateArray().ToList();
            Assert.Equal(3, rows.Count);
            Assert.All(rows, row => Assert.Equal(row.GetProperty("total").GetInt32(),
                row.GetProperty("fromChoices").GetInt32() + row.GetProperty("fromFunniest").GetInt32() + row.GetProperty("fromAccurate").GetInt32()));
            Assert.Contains(rows, row => row.GetProperty("winner").GetBoolean());
        }

        // Every event a player was sent has a version no lower than the one before, and never skips one (IKI-16-R6).
        foreach (var player in players)
        {
            var versions = player.Events.Select(e => e.Payload.GetProperty("version").GetInt32()).ToList();
            for (var i = 1; i < versions.Count; i++) Assert.InRange(versions[i] - versions[i - 1], 0, 1);
        }

        // Play again: everyone is sent a fresh lobby.
        Assert.True((await players[0].Send("PlayAgain")).Ok);
        foreach (var player in players)
            await player.Latest("RoomSnapshot", e => e.GetProperty("snapshot").GetProperty("phase").GetString() == "Lobby" && e.GetProperty("version").GetInt32() > 5);
        foreach (var player in players) await player.DisposeAsync();
    }

    /// <summary>Every authorId anywhere inside a message.</summary>
    private static IEnumerable<string?> AuthorIds(JsonElement element)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object:
                foreach (var property in element.EnumerateObject())
                {
                    if (property.NameEquals("authorId")) yield return property.Value.GetString();
                    foreach (var inner in AuthorIds(property.Value)) yield return inner;
                }
                break;
            case JsonValueKind.Array:
                foreach (var item in element.EnumerateArray())
                    foreach (var inner in AuthorIds(item)) yield return inner;
                break;
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R5")]
    public async Task An_event_in_one_room_reaches_nobody_in_another()
    {
        var (_, first) = await Room(3);
        var (_, second) = await Room(3);
        await second[0].Latest("PlayerJoined", e => e.GetProperty("player").GetProperty("displayName").GetString() == "Cy");
        var before = second.Select(p => p.Events.Count).ToList();
        Assert.True((await first[0].Send("StartMatch")).Ok);
        await first[2].Latest("SlotsAssigned");
        await Task.Delay(150);
        Assert.Equal(before, second.Select(p => p.Events.Count));
        foreach (var player in first.Concat(second)) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R6")]
    public async Task A_removed_player_is_told_and_then_hears_no_more_of_the_room()
    {
        var (_, players) = await Room(3);
        Assert.True((await players[0].Send("RemovePlayer", players[2].PlayerId)).Ok);
        var told = await players[2].Latest("PlayerLeft");
        Assert.Equal(players[2].PlayerId, told.GetProperty("playerId").GetString());
        await players[1].Latest("PlayerLeft");
        var before = players[2].Events.Count;
        Assert.True((await players[0].Send("UpdateSettings", new SettingsDto(8, 3, 45, 50, true))).Ok);
        Assert.Equal(8, (await players[1].Latest("SettingsChanged")).GetProperty("settings").GetProperty("writingMinutes").GetInt32());
        await Task.Delay(100);
        Assert.Equal(before, players[2].Events.Count);
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-16-R5")]
    public async Task A_player_who_reconnects_during_building_is_sent_their_hand_and_nobody_elses()
    {
        var (code, players) = await Room(3);
        await players[0].Send("StartMatch");
        foreach (var player in players)
        {
            var slots = (await player.Latest("SlotsAssigned")).GetProperty("slots");
            foreach (var slot in slots.EnumerateArray().Take(3)) await player.Send("SaveSlot", slot.GetProperty("slotId").GetString(), $"About someone, from {player.PlayerId}");
        }
        foreach (var player in players) { await player.Send("SetReady", true); await Task.Delay(100); }
        await players[1].Latest("HandDealt");
        Assert.True((await players[1].Send("Rejoin", code)).Ok);
        var snapshot = (await players[1].Latest("RoomSnapshot", e => e.GetProperty("snapshot").GetProperty("phase").GetString() == "Building")).GetProperty("snapshot");
        var hand = snapshot.GetProperty("myHand").EnumerateArray().ToList();
        Assert.NotEmpty(hand);
        Assert.All(hand, card => Assert.DoesNotContain(players[1].PlayerId, card.GetProperty("text").GetString()));
        Assert.All(hand, card => Assert.Equal("", card.GetProperty("authorId").GetString()));
        Assert.Equal(0, snapshot.GetProperty("boards").GetArrayLength());
        // A player who is not seated cannot ask for the room.
        var stranger = await Connect();
        Assert.Equal("RoomNotFound", (await stranger.Send("Rejoin", code)).ErrorCode);
        await stranger.DisposeAsync();
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-25-R7")]
    public async Task At_most_ten_commands_in_a_second_from_one_connection_are_applied()
    {
        var (_, players) = await Room(1);
        var results = await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => players[0].Burst("UpdateSettings", new SettingsDto(6, 3, 45, 50, true))));
        Assert.InRange(results.Count(r => r.Ok), 1, 10);
        Assert.All(results.Where(r => !r.Ok), r => Assert.Equal("RateLimited", r.ErrorCode));
        await players[0].DisposeAsync();
    }
}
