// Requirements: IKI-57-R3, IKI-57-R5, IKI-57-R8, IKI-57-R9, IKI-57-R10, IKI-57-R11, IKI-57-R14, IKI-57-R17, IKI-57-R18, IKI-16-R1, IKI-16-R2, IKI-16-R5
using System.Net.Http.Json;
using System.Text.Json;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;

namespace Ikigai.Api.Tests;

/// <summary>What each player is sent of the introductions (IKI-57): counts in the lobby, and answers only to the authors who write about someone.</summary>
public class IntroductionHubTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly string[] Heard = ["RoomSnapshot", "PlayerJoined", "SettingsChanged", "IntroductionChanged", "IntroductionsShown", "PhaseChanged", "SlotsAssigned"];
    private static readonly DateTimeOffset Now = new(2026, 11, 28, 10, 0, 0, TimeSpan.Zero);
    private readonly WebApplicationFactory<Program> _factory;

    public IntroductionHubTests(WebApplicationFactory<Program> factory) => _factory = factory.WithWebHostBuilder(host => host.UseSetting("environment", "Development"));

    /// <summary>One player's connection, which keeps every message it is sent, whatever its name.</summary>
    private sealed class Device(HubConnection hub, string playerId) : IAsyncDisposable
    {
        private readonly List<(string Name, JsonElement Payload)> _events = [];
        public string PlayerId { get; } = playerId;
        public HubConnection Hub { get; } = hub;
        public List<(string Name, JsonElement Payload)> Events { get { lock (_events) return [.. _events]; } }
        public string Everything => string.Join("\n", Events.Select(e => e.Payload.GetRawText()));

        public void Listen()
        {
            foreach (var name in Heard) Hub.On<JsonElement>(name, payload => { lock (_events) _events.Add((name, payload)); });
        }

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

        public Task<CommandResult> Send(string method, params object?[] args) => Hub.InvokeCoreAsync<CommandResult>(method, args);
        public ValueTask DisposeAsync() => Hub.DisposeAsync();
    }

    private async Task<Device> Connect()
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
        var device = new Device(connection, identity!.PlayerId);
        device.Listen();
        await connection.StartAsync();
        return device;
    }

    private async Task<(string Code, List<Device> Players)> Room(int players)
    {
        var names = new[] { "Ana", "Ben", "Cy", "Di" };
        var seated = new List<Device> { await Connect() };
        var created = await seated[0].Hub.InvokeAsync<RoomResult>("CreateRoom", names[0]);
        Assert.True(created.Ok);
        for (var seat = 1; seat < players; seat++)
        {
            var guest = await Connect();
            Assert.True((await guest.Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, names[seat])).Ok);
            seated.Add(guest);
        }
        foreach (var player in seated) await player.Latest("RoomSnapshot");
        return (created.RoomCode!, seated);
    }

    private static SettingsDto Settings(bool introductions) => new(6, 3, 45, 50, true, introductions);

    private static List<string> QuestionIds(JsonElement changed) => changed.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("questionId").GetString()!).ToList();

    private static int Answered(JsonElement changed, string playerId) =>
        changed.GetProperty("answered").EnumerateArray().Where(a => a.GetProperty("playerId").GetString() == playerId).Select(a => a.GetProperty("answered").GetInt32()).SingleOrDefault();

    [Fact]
    [Trait("Requirement", "IKI-57-R3")]
    public async Task Turning_introductions_on_sends_everyone_the_same_six_questions()
    {
        var (_, players) = await Room(3);
        Assert.True((await players[0].Send("UpdateSettings", Settings(true))).Ok);
        var sets = new List<List<string>>();
        foreach (var player in players)
        {
            Assert.True((await player.Latest("SettingsChanged")).GetProperty("settings").GetProperty("introductions").GetBoolean());
            var changed = await player.Latest("IntroductionChanged");
            var questions = changed.GetProperty("questions").EnumerateArray().ToList();
            Assert.Equal(6, questions.Count);
            Assert.Equal(3, questions.Count(q => q.GetProperty("kind").GetString() == "biographical"));
            Assert.Equal(3, questions.Count(q => q.GetProperty("kind").GetString() == "interpersonal"));
            Assert.All(questions, q => Assert.False(string.IsNullOrWhiteSpace(q.GetProperty("text").GetString())));
            sets.Add(QuestionIds(changed));
        }
        Assert.Equal(sets[0], sets[1]);
        Assert.Equal(sets[0], sets[2]);
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R8")]
    public async Task An_answer_raises_the_players_count_on_every_device_and_its_text_reaches_nobody_else()
    {
        var (code, players) = await Room(3);
        Assert.True((await players[0].Send("UpdateSettings", Settings(true))).Ok);
        var questions = QuestionIds(await players[1].Latest("IntroductionChanged"));
        Assert.True((await players[1].Send("SaveIntroduction", questions[0], "Secret answer of Ben")).Ok);
        Assert.True((await players[1].Send("SaveIntroduction", questions[1], "Another secret of Ben")).Ok);
        foreach (var player in players)
            await player.Latest("IntroductionChanged", e => Answered(e, players[1].PlayerId) == 2);
        Assert.DoesNotContain("ecret", players[0].Everything, StringComparison.Ordinal);
        Assert.DoesNotContain("ecret", players[2].Everything, StringComparison.Ordinal);

        // Clearing an answer brings the count down again (IKI-57-R7).
        Assert.True((await players[1].Send("SaveIntroduction", questions[1], "")).Ok);
        await players[0].Latest("IntroductionChanged", e => Answered(e, players[1].PlayerId) == 1 && e.GetProperty("version").GetInt32() > 6);

        // A fresh snapshot gives a player their own answers, the counts, and nobody else's words (IKI-16-R5).
        Assert.True((await players[1].Send("Rejoin", code)).Ok);
        var mine = (await players[1].Latest("RoomSnapshot", e => e.GetProperty("snapshot").GetProperty("introduction").ValueKind == JsonValueKind.Object))
            .GetProperty("snapshot").GetProperty("introduction");
        Assert.Equal("Secret answer of Ben", Assert.Single(mine.GetProperty("myAnswers").EnumerateArray().ToList()).GetProperty("text").GetString());
        Assert.Equal(0, mine.GetProperty("subjectAnswers").GetArrayLength());
        Assert.True((await players[2].Send("Rejoin", code)).Ok);
        var theirs = (await players[2].Latest("RoomSnapshot", e => e.GetProperty("snapshot").GetProperty("introduction").ValueKind == JsonValueKind.Object))
            .GetProperty("snapshot").GetProperty("introduction");
        Assert.Equal(1, Answered(theirs, players[1].PlayerId));
        Assert.Equal(0, theirs.GetProperty("myAnswers").GetArrayLength());
        Assert.DoesNotContain("ecret", players[2].Everything, StringComparison.Ordinal);
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R9")]
    public async Task An_answer_is_refused_while_introductions_are_off_and_once_the_match_has_started()
    {
        var (_, players) = await Room(3);
        var off = await players[1].Send("SaveIntroduction", "bio-1", "Too soon");
        Assert.Equal((false, "IntroductionsOff"), (off.Ok, off.ErrorCode));
        Assert.False(string.IsNullOrEmpty(off.Message));
        Assert.True((await players[0].Send("UpdateSettings", Settings(true))).Ok);
        var questions = QuestionIds(await players[1].Latest("IntroductionChanged"));
        Assert.Equal("TextInvalid", (await players[1].Send("SaveIntroduction", questions[0], new string('x', 121))).ErrorCode);
        Assert.True((await players[0].Send("StartMatch")).Ok);
        Assert.Equal("WrongPhase", (await players[1].Send("SaveIntroduction", questions[0], "Too late")).ErrorCode);
        // Someone in no room has no room to answer in.
        var stranger = await Connect();
        Assert.Equal("RoomNotFound", (await stranger.Send("SaveIntroduction", questions[0], "Hello")).ErrorCode);
        await stranger.DisposeAsync();
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R11")]
    public async Task When_the_match_starts_each_author_is_sent_the_answers_of_the_players_they_write_about()
    {
        var (code, players) = await Room(3);
        Assert.True((await players[0].Send("UpdateSettings", Settings(true))).Ok);
        var questions = QuestionIds(await players[2].Latest("IntroductionChanged"));
        // Cy answers nothing (IKI-57-R13).
        Assert.True((await players[0].Send("SaveIntroduction", questions[0], "Answer of Ana")).Ok);
        Assert.True((await players[1].Send("SaveIntroduction", questions[3], "Answer of Ben")).Ok);
        Assert.True((await players[0].Send("StartMatch")).Ok);

        var expected = new[] { new[] { "Answer of Ben" }, new[] { "Answer of Ana" }, new[] { "Answer of Ana", "Answer of Ben" } };
        for (var seat = 0; seat < 3; seat++)
        {
            var shown = await players[seat].Latest("IntroductionsShown");
            var answers = shown.GetProperty("answers").EnumerateArray().ToList();
            Assert.Equal(expected[seat], answers.Select(a => a.GetProperty("text").GetString()).Order());
            Assert.DoesNotContain(answers, a => a.GetProperty("playerId").GetString() == players[seat].PlayerId);
            // It comes with the start of the match, as one version (IKI-16-R6).
            Assert.Equal((await players[seat].Latest("SlotsAssigned")).GetProperty("version").GetInt32(), shown.GetProperty("version").GetInt32());
        }
        var ben = (await players[2].Latest("IntroductionsShown")).GetProperty("answers").EnumerateArray().Single(a => a.GetProperty("text").GetString() == "Answer of Ben");
        Assert.Equal((players[1].PlayerId, questions[3]), (ben.GetProperty("playerId").GetString(), ben.GetProperty("questionId").GetString()));

        // A player who comes back during Writing is sent them again in the snapshot (IKI-16-R5).
        Assert.True((await players[2].Send("Rejoin", code)).Ok);
        var again = (await players[2].Latest("RoomSnapshot", e => e.GetProperty("snapshot").GetProperty("phase").GetString() == "Writing"))
            .GetProperty("snapshot").GetProperty("introduction");
        Assert.Equal(2, again.GetProperty("subjectAnswers").GetArrayLength());

        // Someone who joins now only watches, and is sent no answer (IKI-57-R14).
        var late = await Connect();
        Assert.True((await late.Hub.InvokeAsync<RoomResult>("JoinRoom", code, "Di")).Ok);
        var watching = (await late.Latest("RoomSnapshot")).GetProperty("snapshot");
        Assert.Equal(0, watching.GetProperty("introduction").GetProperty("subjectAnswers").GetArrayLength());
        Assert.DoesNotContain("Answer of", late.Everything, StringComparison.Ordinal);
        await late.DisposeAsync();
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R17")]
    public async Task With_introductions_turned_off_again_no_author_is_sent_an_answer()
    {
        var (code, players) = await Room(3);
        Assert.True((await players[0].Send("UpdateSettings", Settings(true))).Ok);
        var questions = QuestionIds(await players[1].Latest("IntroductionChanged"));
        Assert.True((await players[1].Send("SaveIntroduction", questions[0], "Kept answer of Ben")).Ok);
        Assert.True((await players[0].Send("UpdateSettings", Settings(false))).Ok);
        Assert.True((await players[0].Send("StartMatch")).Ok);
        foreach (var player in players) await player.Latest("SlotsAssigned");
        await Task.Delay(150);
        Assert.All(players, player => Assert.DoesNotContain(player.Events, e => e.Name == "IntroductionsShown"));
        Assert.DoesNotContain("Kept answer", players[0].Everything, StringComparison.Ordinal);
        Assert.True((await players[0].Send("Rejoin", code)).Ok);
        var snapshot = (await players[0].Latest("RoomSnapshot", e => e.GetProperty("snapshot").GetProperty("phase").GetString() == "Writing")).GetProperty("snapshot");
        Assert.Equal(0, snapshot.GetProperty("introduction").GetProperty("subjectAnswers").GetArrayLength());
        foreach (var player in players) await player.DisposeAsync();
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R11")]
    public void In_a_large_group_the_messages_at_the_start_give_each_author_only_their_own_subjects()
    {
        Assert.True(RoomCode.TryCreate("K7QXM", out var code));
        static PlayerId P(int seat) => new($"p{seat}");
        static DisplayName Name(int seat) => DisplayName.TryCreate($"Player {seat}", out var name) ? name : throw new InvalidOperationException();
        var random = new FixedRandom();
        var room = Domain.Matches.Room.Create(code, P(0), Name(0), Now);
        for (var seat = 1; seat < 12; seat++) Assert.Null(room.Seat(P(seat), Name(seat), Now));
        Assert.Null(room.ChangeSettings(P(0), MatchSettings.Default with { Introductions = true }, Now, random));
        foreach (var player in room.Players) Assert.Null(room.SaveIntroduction(player.Id, room.IntroductionQuestions[0].Id, $"Answer of {player.Id.Value}", Now));
        room.TakeEvents();
        Assert.Null(room.StartMatch(P(0), Now, random));

        var shown = ViewBuilder.Translate(room, room.TakeEvents()).Where(m => m.Name == "IntroductionsShown").ToList();
        Assert.Equal(12, shown.Count);
        foreach (var message in shown)
        {
            var author = message.To!.Value;
            var subjects = room.Match!.Slots.Where(s => s.Author == author).Select(s => s.Subject.Value).Distinct().Order().ToList();
            var answers = ((IntroductionsShownEvent)message.Payload).Answers;
            Assert.Equal(subjects, answers.Select(a => a.PlayerId).Order());
            Assert.Equal(4, answers.Length);
        }
        // The snapshot of someone watching holds no answer, and names the questions and the counts (IKI-57-R14).
        Assert.Null(room.Seat(new PlayerId("late"), DisplayName.TryCreate("Late", out var lateName) ? lateName : throw new InvalidOperationException(), Now));
        var watching = ViewBuilder.SnapshotFor(room, new PlayerId("late"), Now).Introduction!;
        Assert.Empty(watching.SubjectAnswers);
        Assert.Empty(watching.MyAnswers);
        Assert.Equal(6, watching.Questions.Length);
        Assert.Equal(1, watching.Answered.Single(a => a.PlayerId == "p3").Answered);
    }

    [Fact]
    [Trait("Requirement", "IKI-57-R18")]
    public void A_room_that_never_had_introductions_on_says_nothing_of_them_in_its_snapshot()
    {
        Assert.True(RoomCode.TryCreate("K7QXM", out var code));
        var room = Domain.Matches.Room.Create(code, new PlayerId("p0"), DisplayName.TryCreate("Ana", out var name) ? name : throw new InvalidOperationException(), Now);
        var snapshot = ViewBuilder.SnapshotFor(room, new PlayerId("p0"), Now);
        Assert.Null(snapshot.Introduction);
        Assert.False(snapshot.Settings.Introductions);
    }
}
