// Requirements: IKI-15-R14, IKI-15-R15, IKI-25-R10, IKI-25-R11, IKI-27-R5, IKI-27-R6, IKI-27-R8, IKI-27-R11, IKI-32-R2, IKI-32-R4, IKI-32-R6,
// IKI-32-R9, IKI-33-R8
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using Ikigai.Infrastructure;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Ikigai.Api.Tests;

/// <summary>A store that can be made unreachable, and that counts what is asked of it.</summary>
public sealed class SwitchableStore(IDocumentStore inner) : IDocumentStore
{
    public bool Down { get; set; }
    public List<string> Calls { get; } = [];

    private T Reach<T>(string call, Func<T> run)
    {
        if (Down) throw new StoreUnavailableException();
        lock (Calls) Calls.Add(call);
        return run();
    }

    public Task<StoredDocument?> Read(string container, string id) => Reach("read", () => inner.Read(container, id));
    public Task<string?> Create(string container, string id, string json, TimeSpan timeToLive) => Reach("create", () => inner.Create(container, id, json, timeToLive));
    public Task<string?> Replace(string container, string id, string json, string tag, TimeSpan timeToLive) => Reach("replace", () => inner.Replace(container, id, json, tag, timeToLive));
    public Task Upsert(string container, string id, string json, TimeSpan timeToLive) => Reach("upsert", () => inner.Upsert(container, id, json, timeToLive));
    public Task Delete(string container, string id) => Reach("delete", () => inner.Delete(container, id));
    public Task<IReadOnlyList<string>> Ids(string container) => Reach("ids", () => inner.Ids(container));
}

/// <summary>Keeps every log entry the server writes, with its named values.</summary>
public sealed class CapturedLogs : ILoggerProvider
{
    public List<(string Category, string Text, Dictionary<string, object?> Values)> Entries { get; } = [];

    public ILogger CreateLogger(string categoryName) => new Capture(this, categoryName);
    public void Dispose() { }

    private sealed class Capture(CapturedLogs owner, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            var values = state is IEnumerable<KeyValuePair<string, object?>> pairs ? pairs.ToDictionary(p => p.Key, p => p.Value) : [];
            lock (owner.Entries) owner.Entries.Add((category, formatter(state, exception) + " " + exception, values));
        }
    }
}

public sealed class StoreTroubleTests
{
    private readonly TestClock _clock = new();
    private readonly RecordingPublisher _publisher = new();
    private readonly SwitchableStore _store;
    private readonly RoomCommandPipeline _pipeline;

    public StoreTroubleTests()
    {
        _store = new SwitchableStore(new MemoryDocumentStore(_clock));
        _pipeline = new RoomCommandPipeline(new DocumentRoomRepository(_store), _publisher, _clock, new FixedRandom());
    }

    private static PlayerId P(int seat) => new($"p{seat}");

    private async Task<RoomCode> Lobby()
    {
        var created = await new CreateRoomHandler(_pipeline, _publisher).Handle(new CreateRoomCommand(P(0), "Ana"));
        Assert.True(created.Ok);
        foreach (var (seat, name) in new[] { (1, "Ben"), (2, "Cy") })
            Assert.True((await new JoinRoomHandler(_pipeline).Handle(new JoinRoomCommand(created.RoomCode!, P(seat), name))).Ok);
        _publisher.Sent.Clear();
        _store.Calls.Clear();
        return RoomCode.TryCreate(created.RoomCode!, out var code) ? code : throw new InvalidOperationException();
    }

    [Fact]
    [Trait("Requirement", "IKI-27-R11")]
    public async Task While_the_store_cannot_be_reached_a_command_is_refused_with_the_error_that_may_be_tried_again()
    {
        var code = await Lobby();
        _store.Down = true;

        var refused = await new StartMatchHandler(_pipeline).Handle(new StartMatchCommand(code, P(0)));

        Assert.False(refused.Ok);
        Assert.Equal("TryAgain", refused.ErrorCode);
        Assert.Empty(_publisher.Sent);

        _store.Down = false;
        Assert.True((await new StartMatchHandler(_pipeline).Handle(new StartMatchCommand(code, P(0)))).Ok);
        Assert.Contains(_publisher.Sent, sent => sent.Name == "PhaseChanged");
    }

    [Fact]
    [Trait("Requirement", "IKI-27-R11")]
    public async Task While_the_store_cannot_be_reached_no_room_is_made_or_joined()
    {
        var code = await Lobby();
        _store.Down = true;

        var made = await new CreateRoomHandler(_pipeline, _publisher).Handle(new CreateRoomCommand(P(5), "Eve"));
        var joined = await new JoinRoomHandler(_pipeline).Handle(new JoinRoomCommand(code.Value, P(6), "Fay"));

        Assert.Equal((false, "TryAgain"), (made.Ok, made.ErrorCode));
        Assert.Equal((false, "TryAgain"), (joined.Ok, joined.ErrorCode));
        Assert.Empty(_publisher.Sent);
    }

    [Fact]
    [Trait("Requirement", "IKI-27-R5")]
    public async Task An_accepted_command_costs_one_read_and_one_write_of_the_room_document()
    {
        var code = await Lobby();
        Assert.True((await new StartMatchHandler(_pipeline).Handle(new StartMatchCommand(code, P(0)))).Ok);
        Assert.Equal(["read", "replace"], _store.Calls);

        _store.Calls.Clear();
        var room = (await _pipeline.Rooms.Get(code))!;
        var slot = room.Match!.Slots[0];
        _store.Calls.Clear();
        Assert.True((await new SaveSlotHandler(_pipeline).Handle(new SaveSlotCommand(code, slot.Author, slot.Id, "Fixing wifi"))).Ok);

        Assert.Equal(["read", "replace"], _store.Calls);
    }

    [Fact]
    [Trait("Requirement", "IKI-27-R5")]
    public async Task A_refused_command_writes_nothing()
    {
        var code = await Lobby();

        Assert.False((await new StartMatchHandler(_pipeline).Handle(new StartMatchCommand(code, P(1)))).Ok);

        Assert.Equal(["read"], _store.Calls);
    }
}

public sealed class RoomSizeTests
{
    private static PlayerId P(int seat) => new($"p{seat:D2}-{new string('a', 28)}");

    [Fact]
    [Trait("Requirement", "IKI-27-R6")]
    public void The_document_of_a_full_match_of_8_players_stays_under_100_kilobytes()
    {
        var now = new DateTimeOffset(2026, 11, 27, 10, 0, 0, TimeSpan.Zero);
        var random = new FixedRandom();
        var largest = 0;
        void Measure(Room measured) => largest = Math.Max(largest, Encoding.UTF8.GetByteCount(RoomDocument.Write(measured)));
        DisplayName Name(int seat) => DisplayName.TryCreate($"Player number {seat} x", out var name) ? name : throw new InvalidOperationException();

        Assert.True(RoomCode.TryCreate("K7QXM", out var code));
        var room = Room.Create(code, P(0), Name(0), now);
        for (var seat = 1; seat < 8; seat++) Assert.Null(room.Seat(P(seat), Name(seat), now));
        Assert.Null(room.StartMatch(P(0), now));

        // Every author fills every slot with the longest text a card may have.
        foreach (var slot in room.Match!.Slots) Assert.Null(room.SaveSlot(slot.Author, slot.Id, new string('w', 80), now));
        Measure(room);
        foreach (var player in room.Match.Players) Assert.Null(room.SetReady(player.Id, true, random, now));
        Assert.Equal(Phase.Building, room.Phase);

        // Every subject puts as many cards as the rules allow in all four circles.
        Circle[] all = [Circle.Love, Circle.Good, Circle.Needs, Circle.Paid];
        foreach (var player in room.Match.Players)
        {
            foreach (var card in room.Match.HandOf(player.Id)) room.PlaceCard(player.Id, card.Id, all, now);
            Assert.Null(room.SubmitBoard(player.Id, now));
        }
        Measure(room);
        Assert.Equal(Phase.Voting, room.Phase);

        // Everyone casts every vote they may.
        for (var guard = 0; room.Phase == Phase.Voting && guard < 20; guard++)
        {
            var subject = room.Match.VotingSubject!.Value;
            foreach (var voter in room.Match.ExpectedVoters(subject))
                foreach (var category in new[] { VoteCategory.Funniest, VoteCategory.Accurate })
                {
                    if (room.Phase != Phase.Voting || room.Match.VotingSubject != subject) break;
                    var card = room.Match.BoardOf(subject).First(c => c.Author != voter);
                    Assert.Null(room.CastVote(voter, subject, category, card.Id, now));
                }
            Measure(room);
        }
        Assert.Equal(Phase.Reveal, room.Phase);
        for (var guard = 0; room.Phase == Phase.Reveal && guard < 20; guard++) Assert.Null(room.NextReveal(room.HostId, now));
        Measure(room);

        Assert.Equal(Phase.Scores, room.Phase);
        Assert.InRange(largest, 10_000, 100_000);
    }
}

public sealed class SigningKeyTests
{
    private readonly TestClock _clock = new() { Now = DateTimeOffset.UtcNow };
    private readonly MemoryDocumentStore _store;

    public SigningKeyTests() => _store = new MemoryDocumentStore(_clock);

    private async Task<bool> Accepts(TokenService service, string token) =>
        (await new JsonWebTokenHandler().ValidateTokenAsync(token, service.Validation)).IsValid;

    [Fact]
    [Trait("Requirement", "IKI-33-R8")]
    public async Task The_signing_key_is_made_once_and_kept_in_the_store_so_that_a_restart_keeps_every_player()
    {
        var first = await StoredSigningKeys.Ensure(_store, _clock);
        var afterRestart = await StoredSigningKeys.Ensure(_store, _clock);

        var only = Assert.Single(first);
        Assert.True(only.Key.Length >= 32);
        Assert.Null(only.RetiredAt);
        Assert.Equal(first, afterRestart);

        var (token, _) = new TokenService(first, _clock).Issue(new PlayerId("p1"));
        Assert.True(await Accepts(new TokenService(afterRestart, _clock), token));
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R8")]
    public async Task The_document_that_holds_the_keys_never_runs_out()
    {
        await StoredSigningKeys.Ensure(_store, _clock);

        _clock.Pass(TimeSpan.FromDays(3650));
        var document = await _store.Read(Containers.Keys, StoredSigningKeys.DocumentId);

        Assert.NotNull(document);
        Assert.Equal(-1, JsonNode.Parse(document.Json)!["ttl"]!.GetValue<int>());
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R8")]
    public async Task A_replaced_key_still_proves_its_tokens_for_7_days_and_then_no_longer()
    {
        var old = await StoredSigningKeys.Ensure(_store, _clock, generation: 1);
        var (oldToken, _) = new TokenService(old, _clock).Issue(new PlayerId("p1"));

        var replaced = await StoredSigningKeys.Ensure(_store, _clock, generation: 2);

        Assert.Equal(2, replaced.Count);
        Assert.NotEqual(old[0].Key, replaced[0].Key);
        Assert.Null(replaced[0].RetiredAt);
        Assert.Equal(old[0].Key, replaced[1].Key);
        Assert.Equal(_clock.Now, replaced[1].RetiredAt);

        var service = new TokenService(replaced, _clock);
        var (newToken, _) = service.Issue(new PlayerId("p1"));
        Assert.True(await Accepts(service, oldToken));
        Assert.True(await Accepts(service, newToken));
        // A new token is signed by the new key: a server that knows only the old key does not accept it.
        Assert.False(await Accepts(new TokenService(old, _clock), newToken));

        _clock.Pass(TimeSpan.FromDays(6.9));
        Assert.True(await Accepts(service, oldToken));
        _clock.Pass(TimeSpan.FromDays(0.2));
        Assert.False(await Accepts(service, oldToken));
        Assert.True(await Accepts(service, newToken));

        // A server that starts after the 7 days no longer keeps the old key at all.
        var later = await StoredSigningKeys.Ensure(_store, _clock, generation: 2);
        Assert.Equal(replaced[0].Key, Assert.Single(later).Key);
    }

    [Fact]
    [Trait("Requirement", "IKI-33-R8")]
    public async Task Asking_again_for_the_same_generation_replaces_nothing()
    {
        await StoredSigningKeys.Ensure(_store, _clock, generation: 2);
        var first = await StoredSigningKeys.Ensure(_store, _clock, generation: 2);
        var lower = await StoredSigningKeys.Ensure(_store, _clock, generation: 1);

        Assert.Single(first);
        Assert.Equal(first, lower);
    }
}

public sealed class PublicAddressTests : IClassFixture<WebApplicationFactory<Program>>
{
    private const string WebClient = "https://play.example.test";
    private readonly WebApplicationFactory<Program> _plain;

    public PublicAddressTests(WebApplicationFactory<Program> factory) => _plain = factory;

    /// <summary>The server as it runs on the public address: not in development, with one web client address allowed.</summary>
    private WebApplicationFactory<Program> Production(Action<IServiceCollection>? services = null, params (string Key, string Value)[] settings) =>
        _plain.WithWebHostBuilder(host =>
        {
            host.UseSetting("environment", "Production");
            host.UseSetting("Cors:Origins:0", WebClient);
            foreach (var (key, value) in settings) host.UseSetting(key, value);
            if (services is not null) host.ConfigureTestServices(services);
        });

    private static async Task<TestPlayer> Connect(WebApplicationFactory<Program> factory)
    {
        var identity = await (await factory.CreateClient().PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>();
        var connection = new HubConnectionBuilder()
            .WithUrl("http://localhost/hubs/match", options =>
            {
                options.HttpMessageHandlerFactory = _ => factory.Server.CreateHandler();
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
    [Trait("Requirement", "IKI-15-R15")]
    [Trait("Requirement", "IKI-25-R11")]
    public async Task A_browser_is_let_in_from_the_web_clients_own_address_and_from_no_other()
    {
        var client = Production().CreateClient();

        async Task<HttpResponseMessage> From(string origin, string path)
        {
            var request = new HttpRequestMessage(HttpMethod.Get, path);
            request.Headers.Add("Origin", origin);
            return await client.SendAsync(request);
        }

        var own = await From(WebClient, "/api/health");
        Assert.Equal(WebClient, own.Headers.GetValues("Access-Control-Allow-Origin").Single());

        foreach (var other in new[] { "https://elsewhere.example.test", "http://localhost:5175", "https://play.example.test.evil.test" })
            Assert.False((await From(other, "/api/health")).Headers.Contains("Access-Control-Allow-Origin"), other);

        // The same holds for the first call a browser makes to the hub.
        var negotiate = new HttpRequestMessage(HttpMethod.Options, "/hubs/match/negotiate");
        negotiate.Headers.Add("Origin", "https://elsewhere.example.test");
        negotiate.Headers.Add("Access-Control-Request-Method", "POST");
        Assert.False((await client.SendAsync(negotiate)).Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R14")]
    public void More_than_one_instance_without_Azure_SignalR_Service_does_not_start_and_says_why()
    {
        var problem = Assert.ThrowsAny<Exception>(() => Production(null, ("Server:Instances", "2")).CreateClient());

        Assert.Contains("room events would not reach players on another instance", problem.ToString());
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R9")]
    public void A_store_kind_the_server_does_not_know_stops_it_and_names_the_kinds_it_knows()
    {
        var problem = Assert.ThrowsAny<Exception>(() => Production(null, ("Store:Kind", "sql")).CreateClient());

        Assert.Contains("'memory', 'file' and 'cosmos'", problem.ToString());
    }

    [Fact]
    [Trait("Requirement", "IKI-32-R9")]
    public void The_Cosmos_DB_store_needs_the_address_of_its_account()
    {
        var problem = Assert.ThrowsAny<Exception>(() => Production(null, ("Store:Kind", "cosmos")).CreateClient());

        Assert.Contains("Store:Endpoint", problem.ToString());
    }

    [Fact]
    [Trait("Requirement", "IKI-27-R11")]
    public async Task While_the_store_cannot_be_reached_the_API_answers_503_and_recovers_when_it_returns()
    {
        var store = new SwitchableStore(new MemoryDocumentStore(new TestClock { Now = DateTimeOffset.UtcNow }));
        var factory = Production(services => services.AddSingleton<IDocumentStore>(store));
        var client = factory.CreateClient();
        var identity = await (await client.PostAsync("/api/identity", null)).Content.ReadFromJsonAsync<IdentityResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", identity!.Token);
        var game = new StringContent("""{"v":1,"phase":"play","mode":"quick","deck":[],"pos":0,"cards":[],"history":[],"friendQueue":[],"pending":[],"nextId":1}""", Encoding.UTF8, "application/json");

        store.Down = true;
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.PutAsync("/api/games/solo", game)).StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.GetAsync("/api/games/solo")).StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.PostAsync("/api/identity", null)).StatusCode);
        // The health check says the server itself is running, so that it is not restarted for a fault that is not its own.
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/health")).StatusCode);

        store.Down = false;
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/games/solo")).StatusCode);
    }

    [Fact]
    [Trait("Requirement", "IKI-27-R8")]
    [Trait("Requirement", "IKI-25-R10")]
    public async Task Each_command_is_recorded_with_its_name_room_duration_and_result_and_never_with_what_a_player_wrote()
    {
        const string name = "Zebedee-Quill";
        const string text = "Juggling flaming pineapples";
        var logs = new CapturedLogs();
        var factory = Production(services => services.AddLogging(logging => logging.AddProvider(logs).SetMinimumLevel(LogLevel.Trace)));

        await using var host = await Connect(factory);
        var created = await host.Hub.InvokeAsync<RoomResult>("CreateRoom", name);
        var guests = new List<TestPlayer>();
        foreach (var guest in new[] { "Ben", "Cy" })
        {
            guests.Add(await Connect(factory));
            Assert.True((await guests[^1].Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, guest)).Ok);
        }
        Assert.False((await guests[0].Send("StartMatch")).Ok);
        Assert.True((await host.Send("StartMatch")).Ok);
        var slots = await host.Latest("SlotsAssigned");
        var slotId = slots.GetProperty("slots")[0].GetProperty("slotId").GetString();
        Assert.True((await host.Send("SaveSlot", slotId, text)).Ok);
        foreach (var guest in guests) await guest.DisposeAsync();

        List<(string Category, string Text, Dictionary<string, object?> Values)> entries;
        lock (logs.Entries) entries = [.. logs.Entries];
        var commands = entries.Where(e => e.Category == "Ikigai.Commands").ToList();

        var saved = Assert.Single(commands, e => (string?)e.Values["Command"] == "SaveSlot");
        Assert.Equal(created.RoomCode, saved.Values["RoomCode"]);
        Assert.Equal("Ok", saved.Values["Result"]);
        Assert.True(Convert.ToDouble(saved.Values["DurationMs"], System.Globalization.CultureInfo.InvariantCulture) >= 0);
        Assert.True(saved.Values.ContainsKey("RequestUnits"));
        Assert.Equal(created.RoomCode, Assert.Single(commands, e => (string?)e.Values["Command"] == "CreateRoom").Values["RoomCode"]);
        Assert.Contains(commands, e => (string?)e.Values["Command"] == "StartMatch" && (string?)e.Values["Result"] == "NotHost");
        Assert.Contains(commands, e => (string?)e.Values["Command"] == "StartMatch" && (string?)e.Values["Result"] == "Ok");

        // Nothing the server wrote down, in any category, holds a display name or a card's text.
        Assert.DoesNotContain(entries, e => e.Text.Contains(name) || e.Text.Contains(text) || e.Values.Values.Any(v => v?.ToString() is { } value && (value.Contains(name) || value.Contains(text))));
    }
}

/// <summary>
/// The Cosmos DB store, tried against a real account or the emulator. These run only where the environment variable
/// IKIGAI_COSMOS_ENDPOINT names one; IKIGAI_COSMOS_KEY gives the emulator's key, and without it the signed-in Azure
/// identity is used. They use a database of their own, "ikigai-tests".
/// </summary>
public sealed class CosmosStoreTests
{
    private sealed class CosmosFactAttribute : FactAttribute
    {
        public CosmosFactAttribute()
        {
            if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("IKIGAI_COSMOS_ENDPOINT"))) Skip = "IKIGAI_COSMOS_ENDPOINT is not set, so there is no Cosmos DB to try.";
        }
    }

    private static async Task<CosmosDocumentStore> Store()
    {
        var store = CosmosDocumentStore.Connect(
            Environment.GetEnvironmentVariable("IKIGAI_COSMOS_ENDPOINT")!, "ikigai-tests", Environment.GetEnvironmentVariable("IKIGAI_COSMOS_KEY"));
        await store.CreateContainersForTests();
        return store;
    }

    private static string Id() => "T" + Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();

    [CosmosFact]
    [Trait("Requirement", "IKI-32-R4")]
    public async Task A_document_is_replaced_only_by_whoever_holds_its_latest_tag()
    {
        var store = await Store();
        var id = Id();
        var day = TimeSpan.FromDays(1);
        string Room(int n) => $$"""{"id":"{{id}}","roomCode":"{{id}}","ttl":86400,"n":{{n}}}""";

        var first = await store.Create(Containers.Rooms, id, Room(1), day);
        Assert.NotNull(first);
        Assert.Null(await store.Create(Containers.Rooms, id, Room(9), day));

        var second = await store.Replace(Containers.Rooms, id, Room(2), first, day);
        Assert.NotNull(second);
        Assert.NotEqual(first, second);
        Assert.Null(await store.Replace(Containers.Rooms, id, Room(3), first, day));

        var read = await store.Read(Containers.Rooms, id);
        Assert.Equal(2, JsonNode.Parse(read!.Json)!["n"]!.GetValue<int>());
        Assert.Equal(second, read.Tag);
        Assert.Contains(id, await store.Ids(Containers.Rooms));

        await store.Delete(Containers.Rooms, id);
        Assert.Null(await store.Read(Containers.Rooms, id));
        Assert.Null(await store.Replace(Containers.Rooms, id, Room(4), second, day));
        await store.Delete(Containers.Rooms, id);
    }

    [CosmosFact]
    [Trait("Requirement", "IKI-32-R2")]
    public async Task Players_solo_games_and_keys_are_each_kept_under_their_own_partition_key()
    {
        var store = await Store();
        var id = Id().ToLowerInvariant();
        var clock = new TestClock { Now = DateTimeOffset.UtcNow };

        var players = new DocumentPlayerRepository(store);
        await players.Save(new Player(new PlayerId(id), clock.Now));
        Assert.Equal(clock.Now, (await players.Get(new PlayerId(id)))!.CreatedAt);

        var games = new DocumentSoloGameRepository(store);
        await games.Save(new Domain.Reflection.SavedSoloGame(new PlayerId(id), """{"v":1}""", clock.Now));
        await games.Save(new Domain.Reflection.SavedSoloGame(new PlayerId(id), """{"v":1,"pos":2}""", clock.Now));
        Assert.Contains("\"pos\":2", (await games.Get(new PlayerId(id)))!.Game);
        await games.Remove(new PlayerId(id));
        Assert.Null(await games.Get(new PlayerId(id)));

        var keys = await StoredSigningKeys.Ensure(store, clock);
        Assert.Equal(keys, await StoredSigningKeys.Ensure(store, clock));
        await store.Delete(Containers.Players, id);
    }

    [CosmosFact]
    [Trait("Requirement", "IKI-32-R3")]
    public async Task A_room_comes_back_from_Cosmos_DB_as_it_went_in_and_two_writers_do_not_overwrite_each_other()
    {
        var rooms = new DocumentRoomRepository(await Store());
        var now = DateTimeOffset.UtcNow;
        RoomCode code = default;
        Room? room = null;
        var random = new SystemRandom();
        for (var tries = 0; tries < 20 && room is null; tries++)
        {
            code = RoomCode.Generate(random);
            var made = Room.Create(code, new PlayerId("p0"), DisplayName.TryCreate("Ana", out var name) ? name : throw new InvalidOperationException(), now);
            if (await rooms.Add(made)) room = made;
        }
        Assert.NotNull(room);

        var mine = (await rooms.Get(code))!;
        var theirs = (await rooms.Get(code))!;
        Assert.Null(theirs.ChangeSettings(new PlayerId("p0"), MatchSettings.Default with { VotingSeconds = 30 }, now));
        await rooms.Save(theirs, 1);
        Assert.Null(mine.ChangeSettings(new PlayerId("p0"), MatchSettings.Default with { VotingSeconds = 60 }, now));
        await Assert.ThrowsAsync<RoomChangedElsewhereException>(() => rooms.Save(mine, 1));

        Assert.Equal(30, (await rooms.Get(code))!.Settings.VotingSeconds);
        await rooms.Remove(code);
        Assert.Null(await rooms.Get(code));
    }
}
