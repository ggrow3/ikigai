// Requirements: IKI-32-R3, IKI-32-R4, IKI-32-R5, IKI-32-R6, IKI-32-R7, IKI-32-R9, IKI-24-R3, IKI-24-R7, IKI-24-R9, IKI-24-R11, IKI-11-R6,
// IKI-40-R22, IKI-33-R6
using System.Text.Json;
using System.Text.Json.Nodes;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using Ikigai.Infrastructure;

namespace Ikigai.Api.Tests;

/// <summary>A clock a test moves by hand.</summary>
public sealed class TestClock : IClock
{
    public DateTimeOffset Now { get; set; } = new(2026, 11, 27, 10, 0, 0, TimeSpan.Zero);
    public void Pass(TimeSpan time) => Now += time;
}

public sealed class FixedRandom : IRandomSource
{
    private readonly Random _random = new(7);
    public double Next() => _random.NextDouble();
}

/// <summary>Keeps what would have been sent, so that a test can look at it.</summary>
public sealed class RecordingPublisher : IEventPublisher
{
    public List<(string? Player, string Name, object Payload)> Sent { get; } = [];

    public Task ToRoom(RoomCode room, string name, object payload)
    {
        Sent.Add((null, name, payload));
        return Task.CompletedTask;
    }

    public Task ToPlayer(PlayerId player, string name, object payload)
    {
        Sent.Add((player.Value, name, payload));
        return Task.CompletedTask;
    }
}

/// <summary>A store in which someone else always gets in first, a given number of times (IKI-32-R5).</summary>
public sealed class ContendedStore(IDocumentStore inner, int timesBeaten) : IDocumentStore
{
    public int Left { get; private set; } = timesBeaten;

    public Task<StoredDocument?> Read(string container, string id) => inner.Read(container, id);
    public Task<string?> Create(string container, string id, string json, TimeSpan timeToLive) => inner.Create(container, id, json, timeToLive);
    public Task Upsert(string container, string id, string json, TimeSpan timeToLive) => inner.Upsert(container, id, json, timeToLive);
    public Task Delete(string container, string id) => inner.Delete(container, id);
    public Task<IReadOnlyList<string>> Ids(string container) => inner.Ids(container);

    public async Task<string?> Replace(string container, string id, string json, string tag, TimeSpan timeToLive)
    {
        if (Left <= 0) return await inner.Replace(container, id, json, tag, timeToLive);
        Left--;
        // The other instance writes the document it read back again, which changes its tag.
        var current = await inner.Read(container, id);
        await inner.Upsert(container, id, current!.Json, timeToLive);
        return null;
    }
}

public sealed class PersistenceTests : IDisposable
{
    private readonly TestClock _clock = new();
    private readonly string _folder = Path.Combine(Path.GetTempPath(), "ikigai-tests-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        if (Directory.Exists(_folder)) Directory.Delete(_folder, recursive: true);
    }

    private IDocumentStore Store(string kind) => kind == "file" ? new FileDocumentStore(_folder, _clock) : new MemoryDocumentStore(_clock);

    private static PlayerId P(int seat) => new($"p{seat}");
    private static DisplayName Name(string raw) => DisplayName.TryCreate(raw, out var name) ? name : throw new ArgumentException(raw);
    private static RoomCode Code(string raw = "K7QXM") => RoomCode.TryCreate(raw, out var code) ? code : throw new ArgumentException(raw);

    private Room Lobby(int players = 3, string code = "K7QXM")
    {
        var room = Room.Create(Code(code), P(0), Name("Ana"), _clock.Now);
        var names = new[] { "Ana", "Ben", "Cy", "Di" };
        for (var seat = 1; seat < players; seat++) Assert.Null(room.Seat(P(seat), Name(names[seat]), _clock.Now));
        room.TakeEvents();
        return room;
    }

    [Theory]
    [InlineData("memory")]
    [InlineData("file")]
    [Trait("Requirement", "IKI-32-R4")]
    public async Task A_document_is_replaced_only_by_whoever_holds_its_latest_tag(string kind)
    {
        var store = Store(kind);
        var day = TimeSpan.FromDays(1);

        var first = await store.Create("rooms", "K7QXM", """{"n":1}""", day);
        Assert.NotNull(first);
        Assert.Null(await store.Create("rooms", "K7QXM", """{"n":9}""", day));

        var second = await store.Replace("rooms", "K7QXM", """{"n":2}""", first, day);
        Assert.NotNull(second);
        Assert.NotEqual(first, second);
        Assert.Null(await store.Replace("rooms", "K7QXM", """{"n":3}""", first, day));

        var read = await store.Read("rooms", "K7QXM");
        Assert.Equal(2, JsonNode.Parse(read!.Json)!["n"]!.GetValue<int>());
        Assert.Equal(second, read.Tag);
        Assert.Equal(["K7QXM"], await store.Ids("rooms"));
        Assert.Empty(await store.Ids("players"));

        await store.Delete("rooms", "K7QXM");
        Assert.Null(await store.Read("rooms", "K7QXM"));
    }

    [Theory]
    [InlineData("memory")]
    [InlineData("file")]
    [Trait("Requirement", "IKI-32-R6")]
    public async Task A_document_lives_for_its_time_after_its_last_write(string kind)
    {
        var store = Store(kind);
        var tag = await store.Create("rooms", "K7QXM", "{}", TimeSpan.FromHours(24));

        _clock.Pass(TimeSpan.FromHours(23));
        tag = await store.Replace("rooms", "K7QXM", "{}", tag!, TimeSpan.FromHours(24));
        _clock.Pass(TimeSpan.FromHours(23));
        Assert.NotNull(await store.Read("rooms", "K7QXM"));

        _clock.Pass(TimeSpan.FromHours(2));
        Assert.Null(await store.Read("rooms", "K7QXM"));
        Assert.Null(await store.Replace("rooms", "K7QXM", "{}", tag!, TimeSpan.FromHours(24)));
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R9")]
    public async Task The_file_store_keeps_documents_for_a_server_that_starts_again()
    {
        await new FileDocumentStore(_folder, _clock).Create("rooms", "K7QXM", """{"n":1}""", TimeSpan.FromDays(1));

        var read = await new FileDocumentStore(_folder, _clock).Read("rooms", "K7QXM");

        Assert.Equal(1, JsonNode.Parse(read!.Json)!["n"]!.GetValue<int>());
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R9")]
    public async Task The_file_store_refuses_an_id_that_could_leave_its_folder()
    {
        var store = new FileDocumentStore(_folder, _clock);
        await Assert.ThrowsAsync<ArgumentException>(() => store.Read("rooms", "..\\..\\secrets"));
        await Assert.ThrowsAsync<ArgumentException>(() => store.Upsert("../rooms", "K7QXM", "{}", TimeSpan.FromDays(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R3")]
    [Trait("Requirement", "IKI-32-R7")]
    public void A_room_document_has_an_id_a_partition_key_a_schema_version_and_a_time_to_live()
    {
        var room = Lobby();
        Assert.Null(room.StartMatch(P(0), _clock.Now));

        var document = JsonNode.Parse(RoomDocument.Write(room))!;

        Assert.Equal("K7QXM", document["id"]!.GetValue<string>());
        Assert.Equal("K7QXM", document["roomCode"]!.GetValue<string>());
        Assert.Equal(1, document["schemaVersion"]!.GetValue<int>());
        Assert.Equal(86400, document["ttl"]!.GetValue<int>());
        Assert.Equal(room.Deadline, document["deadlineUtc"]!.GetValue<DateTimeOffset>());
        Assert.Equal("writing", document["room"]!["phase"]!.GetValue<string>());
        Assert.Equal(room.Match!.Slots.Count, document["room"]!["match"]!["slots"]!.AsArray().Count);
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R7")]
    public void A_room_document_of_a_schema_version_this_server_does_not_know_is_not_read()
    {
        var document = JsonNode.Parse(RoomDocument.Write(Lobby()))!;
        document["schemaVersion"] = 99;

        Assert.Throws<NotSupportedException>(() => RoomDocument.Read(document.ToJsonString()));
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R3")]
    public async Task A_room_comes_back_from_the_store_as_it_went_in()
    {
        var rooms = new DocumentRoomRepository(Store("memory"));
        var room = Lobby();
        Assert.True(await rooms.Add(room));
        Assert.False(await rooms.Add(Lobby()));

        var loaded = (await rooms.Get(Code()))!;
        Assert.Null(loaded.StartMatch(P(0), _clock.Now));
        var slot = loaded.Match!.Slots[0];
        Assert.Null(loaded.SaveSlot(slot.Author, slot.Id, "Fixing everyone's wifi", _clock.Now));
        await rooms.Save(loaded, 1);

        var again = (await rooms.Get(Code()))!;
        Assert.Equal(JsonSerializer.Serialize(loaded.ToState()), JsonSerializer.Serialize(again.ToState()));
        Assert.Equal("Fixing everyone's wifi", again.Match!.Slots[0].Text);
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R4")]
    public async Task A_room_changed_by_someone_else_since_it_was_loaded_is_not_saved_over()
    {
        var rooms = new DocumentRoomRepository(Store("memory"));
        await rooms.Add(Lobby());
        var mine = (await rooms.Get(Code()))!;
        var theirs = (await rooms.Get(Code()))!;

        Assert.Null(theirs.ChangeSettings(P(0), MatchSettings.Default with { VotingSeconds = 30 }, _clock.Now));
        await rooms.Save(theirs, 1);
        Assert.Null(mine.ChangeSettings(P(0), MatchSettings.Default with { VotingSeconds = 60 }, _clock.Now));

        await Assert.ThrowsAsync<RoomChangedElsewhereException>(() => rooms.Save(mine, 1));
        Assert.Equal(30, (await rooms.Get(Code()))!.Settings.VotingSeconds);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R11")]
    public async Task A_room_is_gone_24_hours_after_its_last_activity()
    {
        var rooms = new DocumentRoomRepository(Store("memory"));
        await rooms.Add(Lobby());

        _clock.Pass(TimeSpan.FromHours(23));
        var room = (await rooms.Get(Code()))!;
        Assert.Null(room.ChangeSettings(P(0), MatchSettings.Default with { VotingSeconds = 30 }, _clock.Now));
        await rooms.Save(room, 1);

        _clock.Pass(TimeSpan.FromHours(23));
        Assert.NotNull(await rooms.Get(Code()));
        _clock.Pass(TimeSpan.FromHours(2));
        Assert.Null(await rooms.Get(Code()));
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R3")]
    public async Task The_repository_knows_which_rooms_need_looking_at_and_learns_it_again_from_the_store()
    {
        var store = Store("memory");
        var rooms = new DocumentRoomRepository(store);
        var room = Lobby();
        await rooms.Add(room);
        Assert.Empty(await rooms.FindDue(_clock.Now.AddDays(1)));

        Assert.Null(room.StartMatch(P(0), _clock.Now));
        await rooms.Save(room, 1);
        Assert.Empty(await rooms.FindDue(_clock.Now.AddSeconds(359)));
        Assert.Equal([Code()], await rooms.FindDue(_clock.Now.AddSeconds(360)));

        // A server that has just started knows nothing until it loads the room.
        var restarted = new DocumentRoomRepository(store);
        Assert.Empty(await restarted.FindDue(_clock.Now.AddSeconds(360)));
        Assert.Equal([Code()], await restarted.All());
        await restarted.Get(Code());
        Assert.Equal([Code()], await restarted.FindDue(_clock.Now.AddSeconds(360)));

        await restarted.Remove(Code());
        Assert.Empty(await restarted.FindDue(_clock.Now.AddDays(1)));
        Assert.Null(await restarted.Get(Code()));
    }

    private (RoomCommandPipeline Pipeline, DocumentRoomRepository Rooms, RecordingPublisher Sent) Pipeline(IDocumentStore store)
    {
        var rooms = new DocumentRoomRepository(store);
        var sent = new RecordingPublisher();
        return (new RoomCommandPipeline(rooms, sent, _clock, new FixedRandom()), rooms, sent);
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R5")]
    public async Task A_command_beaten_to_the_store_once_is_made_again_on_the_newer_room()
    {
        var store = new ContendedStore(Store("memory"), timesBeaten: 1);
        var (pipeline, rooms, sent) = Pipeline(store);
        var lobby = Lobby();
        await rooms.Add(lobby);

        var result = await new StartMatchHandler(pipeline).Handle(new StartMatchCommand(Code(), P(0)));

        Assert.True(result.Ok);
        var room = (await rooms.Get(Code()))!;
        Assert.Equal(Phase.Writing, room.Phase);
        // The change was made once, not twice.
        Assert.Equal(lobby.Version + 1, room.Version);
        Assert.Single(sent.Sent, m => m.Name == "PhaseChanged");
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R5")]
    public async Task A_command_beaten_to_the_store_twice_is_answered_with_try_again_and_sends_nothing()
    {
        var store = new ContendedStore(Store("memory"), timesBeaten: 2);
        var (pipeline, rooms, sent) = Pipeline(store);
        await rooms.Add(Lobby());

        var result = await new StartMatchHandler(pipeline).Handle(new StartMatchCommand(Code(), P(0)));

        Assert.False(result.Ok);
        Assert.Equal("TryAgain", result.ErrorCode);
        Assert.Empty(sent.Sent);
        Assert.Equal(Phase.Lobby, (await rooms.Get(Code()))!.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R7")]
    public async Task A_player_gone_from_the_lobby_for_over_a_minute_is_unseated_when_the_room_is_next_looked_at()
    {
        var (pipeline, rooms, sent) = Pipeline(Store("memory"));
        await rooms.Add(Lobby());
        await new MarkConnectionHandler(pipeline).Handle(new MarkConnectionCommand(Code(), P(2), false));
        Assert.Empty(await rooms.FindDue(_clock.Now.AddSeconds(59)));

        _clock.Pass(TimeSpan.FromSeconds(61));
        var due = await rooms.FindDue(_clock.Now);
        Assert.Equal([Code()], due);
        await new AdvanceIfDueHandler(pipeline).Handle(new AdvanceIfDueCommand(due[0]));

        Assert.Null((await rooms.Get(Code()))!.Player(P(2)));
        Assert.Contains(sent.Sent, m => m is { Name: "PlayerLeft", Payload: PlayerLeftEvent { PlayerId: "p2" } });
        Assert.Empty(await rooms.FindDue(_clock.Now.AddDays(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R9")]
    [Trait("Requirement", "IKI-40-R22")]
    public async Task A_match_left_to_one_player_ends_and_everyone_is_sent_the_scores_and_the_room_whole()
    {
        var (pipeline, rooms, sent) = Pipeline(Store("memory"));
        await rooms.Add(Lobby());
        await new StartMatchHandler(pipeline).Handle(new StartMatchCommand(Code(), P(0)));
        await new MarkConnectionHandler(pipeline).Handle(new MarkConnectionCommand(Code(), P(1), false));
        await new MarkConnectionHandler(pipeline).Handle(new MarkConnectionCommand(Code(), P(2), false));
        sent.Sent.Clear();

        _clock.Pass(TimeSpan.FromSeconds(121));
        foreach (var code in await rooms.FindDue(_clock.Now)) await new AdvanceIfDueHandler(pipeline).Handle(new AdvanceIfDueCommand(code));

        Assert.Equal(Phase.Scores, (await rooms.Get(Code()))!.Phase);
        Assert.Contains(sent.Sent, m => m is { Name: "PhaseChanged", Payload: PhaseChangedEvent { Phase: "Scores" } });
        Assert.Contains(sent.Sent, m => m.Name == "ScoresPublished");
        var snapshot = Assert.IsType<RoomSnapshotEvent>(sent.Sent.Single(m => m.Player == "p0" && m.Name == "RoomSnapshot").Payload).Snapshot;
        Assert.Equal("Scores", snapshot.Phase);
        Assert.Equal(3, snapshot.Scores!.Leaderboard.Length);
        Assert.Equal(3, snapshot.Boards.Length);
        // All of these messages are one change of the room (IKI-16-R6).
        Assert.Empty(await rooms.FindDue(_clock.Now.AddDays(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R7")]
    public async Task A_server_that_starts_again_treats_every_player_as_gone_until_they_return()
    {
        var store = Store("memory");
        var (before, rooms, _) = Pipeline(store);
        await rooms.Add(Lobby());

        var (pipeline, restarted, _) = Pipeline(store);
        foreach (var code in await restarted.All()) await new MarkEveryoneGoneHandler(pipeline).Handle(new MarkEveryoneGoneCommand(code));
        Assert.All((await restarted.Get(Code()))!.Players, p => Assert.False(p.Connected));

        await new RejoinHandler(pipeline).Handle(new RejoinCommand("K7QXM", P(0)));
        _clock.Pass(TimeSpan.FromSeconds(61));
        foreach (var code in await restarted.FindDue(_clock.Now)) await new AdvanceIfDueHandler(pipeline).Handle(new AdvanceIfDueCommand(code));

        var room = (await restarted.Get(Code()))!;
        Assert.Equal([P(0)], room.Players.Select(p => p.Id));
        Assert.NotNull(before);
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R6")]
    public async Task A_player_is_kept_as_an_identifier_and_two_times()
    {
        var store = Store("memory");
        var players = new DocumentPlayerRepository(store);
        var player = new Player(new PlayerId("abc123"), _clock.Now);
        player.Seen(_clock.Now.AddDays(2));
        await players.Save(player);

        var back = (await players.Get(new PlayerId("abc123")))!;
        Assert.Equal(player.CreatedAt, back.CreatedAt);
        Assert.Equal(player.LastSeenAt, back.LastSeenAt);
        var document = JsonNode.Parse((await store.Read("players", "abc123"))!.Json)!.AsObject();
        Assert.Equal(["createdUtc", "id", "lastSeenUtc", "schemaVersion", "ttl"], document.Select(p => p.Key).Order());
        Assert.Null(await players.Get(new PlayerId("nobody")));
    }

    private static JsonElement SharedCases()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder is not null && !Directory.Exists(Path.Combine(folder.FullName, "specs"))) folder = folder.Parent;
        return JsonDocument.Parse(File.ReadAllText(Path.Combine(folder!.FullName, "shared", "rule-cases.json"))).RootElement;
    }

    [Fact]
    [Trait("Requirement", "IKI-11-R6")]
    public void Saved_solo_games_are_checked_and_cleaned_as_the_cases_shared_with_the_client_say()
    {
        var cases = SharedCases().GetProperty("soloGames").EnumerateArray().ToList();
        Assert.True(cases.Count >= 10);
        foreach (var item in cases)
        {
            var name = item.GetProperty("name").GetString();
            var cleaned = SoloGameCleaner.Clean(item.GetProperty("raw"));
            var expected = item.GetProperty("clean");
            if (expected.ValueKind == JsonValueKind.Null) Assert.True(cleaned is null, name);
            else Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected.GetRawText()), cleaned), $"{name}: {cleaned?.ToJsonString()}");
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-11-R6")]
    public void A_saved_solo_game_has_at_most_200_deck_items_and_500_cards()
    {
        static JsonElement Game(int deck, int cards) => JsonSerializer.SerializeToElement(new
        {
            v = 1, phase = "play", mode = "full", pos = 0, nextId = cards + 1,
            deck = Enumerable.Range(0, deck).Select(i => new { kind = "deck", text = $"Card {i}" }),
            cards = Enumerable.Range(1, cards).Select(i => new { id = i, text = $"Kept {i}", source = "own", circles = new[] { "love" } }),
        });

        Assert.NotNull(SoloGameCleaner.Clean(Game(200, 500)));
        Assert.Null(SoloGameCleaner.Clean(Game(201, 1)));
        Assert.Null(SoloGameCleaner.Clean(Game(1, 501)));
    }

    [Fact]
    [Trait("Requirement", "IKI-11-R6")]
    public void Cleaning_a_cleaned_game_changes_nothing()
    {
        foreach (var item in SharedCases().GetProperty("soloGames").EnumerateArray())
        {
            var once = SoloGameCleaner.Clean(item.GetProperty("raw"));
            if (once is null) continue;
            var twice = SoloGameCleaner.Clean(JsonSerializer.SerializeToElement(once));
            Assert.True(JsonNode.DeepEquals(once, twice), item.GetProperty("name").GetString());
        }
    }
}
