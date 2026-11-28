// Requirements: IKI-40-R1, IKI-40-R7, IKI-40-R8, IKI-40-R13, IKI-40-R14, IKI-40-R16, IKI-40-R19, IKI-40-R23, IKI-16-R5, IKI-25-R3, IKI-25-R4
using System.Net.Http.Json;
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;

namespace Ikigai.Api.Tests;

/// <summary>What each player is sent in the Duo and Large group variants.</summary>
public sealed class VariantViewTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 27, 10, 0, 0, TimeSpan.Zero);
    private static readonly string[] Names = ["Ana", "Ben", "Cy", "Di", "Eve", "Flo", "Gus", "Hal", "Ida", "Jo", "Kit", "Lu", "Mo", "Nia", "Oz", "Pip"];
    private readonly FixedRandom _random = new();

    private static PlayerId P(int seat) => new($"p{seat}");

    private static Room Lobby(int players)
    {
        Assert.True(RoomCode.TryCreate("K7QXM", out var code));
        DisplayName Name(int seat) => DisplayName.TryCreate(Names[seat], out var name) ? name : throw new InvalidOperationException();
        var room = Room.Create(code, P(0), Name(0), Now);
        for (var seat = 1; seat < players; seat++) Assert.Null(room.Seat(P(seat), Name(seat), Now));
        return room;
    }

    /// <summary>A match in Building: everyone has written every card.</summary>
    private Room Building(int players)
    {
        var room = Lobby(players);
        Assert.Null(room.StartMatch(P(0), Now));
        foreach (var slot in room.Match!.Slots.ToList()) Assert.Null(room.SaveSlot(slot.Author, slot.Id, $"About {slot.Subject.Value} by {slot.Author.Value}", Now));
        foreach (var player in room.Players.ToList()) Assert.Null(room.SetReady(player.Id, true, _random, Now));
        Assert.Equal(Phase.Building, room.Phase);
        return room;
    }

    /// <summary>A match in Voting: everyone has chosen as many cards as they may.</summary>
    private Room Voting(int players)
    {
        var room = Building(players);
        foreach (var board in room.Match!.Boards.ToList())
        {
            foreach (var card in room.Match.HandOf(board.Subject).Take(board.ChoiceLimit).ToList())
                Assert.Null(room.PlaceCard(board.Subject, card.Id, [card.SuggestedCircle], Now));
            Assert.Null(room.SubmitBoard(board.Subject, Now));
        }
        Assert.Equal(Phase.Voting, room.Phase);
        room.TakeEvents();
        return room;
    }

    private static RoomSnapshot View(Room room, int seat) => ViewBuilder.SnapshotFor(room, P(seat), Now);

    [Fact]
    [Trait("Requirement", "IKI-40-R7")]
    public void In_Duo_a_player_is_told_who_wrote_the_cards_in_their_hand()
    {
        var room = Building(2);

        var view = View(room, 0);

        Assert.Equal("Duo", view.Variant);
        Assert.Equal(8, view.MyHand.Length);
        Assert.All(view.MyHand, card => Assert.Equal("p1", card.AuthorId));
    }

    [Fact]
    [Trait("Requirement", "IKI-25-R3")]
    public void In_the_Standard_and_Large_group_variants_the_authors_of_a_hand_stay_hidden()
    {
        Assert.All(View(Building(3), 0).MyHand, card => Assert.Equal("", card.AuthorId));
        var large = View(Building(9), 0);
        Assert.Equal("LargeGroup", large.Variant);
        Assert.All(large.MyHand, card => Assert.Equal("", card.AuthorId));
        Assert.Null(View(Lobby(3), 0).Variant);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R8")]
    public void In_Duo_voting_each_player_is_shown_their_own_board_to_give_stars_on()
    {
        var room = Voting(2);

        foreach (var seat in new[] { 0, 1 })
        {
            var board = View(room, seat).Voting!;
            Assert.Equal($"p{seat}", board.SubjectId);
            Assert.Equal((1, 1), (board.BoardNumber, board.BoardCount));
            Assert.Empty(board.MyCardIds);
            Assert.Equal((0, 2), (board.VotersDone, board.VotersExpected));
            Assert.All(board.Cards, card => Assert.Equal($"p{1 - seat}", card.AuthorId));
        }
        Assert.Null(View(room, 0).Gallery);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R8")]
    public void In_Duo_voting_the_boards_are_sent_to_each_player_and_progress_counts_the_players_who_have_given_both_stars()
    {
        var room = Building(2);
        room.TakeEvents();
        foreach (var board in room.Match!.Boards.ToList())
        {
            Assert.Null(room.PlaceCard(board.Subject, room.Match.HandOf(board.Subject)[0].Id, [Circle.Love], Now));
            Assert.Null(room.SubmitBoard(board.Subject, Now));
        }
        var shown = ViewBuilder.Translate(room, room.TakeEvents()).Where(m => m.Name == "VotingBoardShown").ToList();
        Assert.Equal(["p0", "p1"], shown.Select(m => m.To!.Value.Value));
        Assert.All(shown, m => Assert.Equal(m.To!.Value.Value, ((VotingBoardShownEvent)m.Payload).Board.SubjectId));

        var card = room.Match.BoardOf(P(0))[0];
        int ProgressAfter(VoteCategory category)
        {
            Assert.Null(room.CastVote(P(0), P(0), category, card.Id, Now));
            return ((VoteProgressChangedEvent)ViewBuilder.Translate(room, room.TakeEvents()).Single(m => m.Name == "VoteProgressChanged").Payload).VotersDone;
        }

        Assert.Equal(0, ProgressAfter(VoteCategory.Funniest));
        Assert.Equal(1, ProgressAfter(VoteCategory.Accurate));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R13")]
    [Trait("Requirement", "IKI-25-R4")]
    public void In_a_large_group_voting_a_player_is_sent_every_board_with_their_own_votes_and_how_many_they_have_left()
    {
        var room = Voting(9);

        var view = View(room, 0);

        Assert.Null(view.Voting);
        Assert.Equal(9, view.Gallery!.Length);
        Assert.Equal(room.Players.Select(p => p.Id.Value), view.Gallery.Select(b => b.SubjectId));
        Assert.Equal(Enumerable.Range(1, 9), view.Gallery.Select(b => b.BoardNumber));
        Assert.All(view.Gallery, board => Assert.Equal(9, board.BoardCount));
        Assert.All(view.Gallery.SelectMany(b => b.Cards), card => Assert.Equal("", card.AuthorId));
        Assert.Equal(new VotesLeftDto(3, 3), view.VotesLeft);
        // The cards a player wrote are marked, so that the screen can stop them voting for those.
        var mine = room.Match!.Cards.Where(c => c.IsChosen && c.Author == P(0)).Select(c => c.Id).Order();
        Assert.Equal(mine, view.Gallery.SelectMany(b => b.MyCardIds).Order());
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R13")]
    [Trait("Requirement", "IKI-40-R14")]
    public void In_a_large_group_a_vote_is_answered_with_the_voters_own_gallery_and_nobody_elses_votes()
    {
        var room = Voting(9);
        var card = room.Match!.BoardOf(P(5)).First(c => c.Author != P(0));
        Assert.Null(room.CastVote(P(0), P(5), VoteCategory.Funniest, card.Id, Now));

        var messages = ViewBuilder.Translate(room, room.TakeEvents());

        var gallery = Assert.Single(messages, m => m.Name == "VotingGalleryShown");
        Assert.Equal(P(0), gallery.To);
        var payload = (VotingGalleryShownEvent)gallery.Payload;
        Assert.Equal(new VotesLeftDto(2, 3), payload.VotesLeft);
        Assert.Equal(card.Id, payload.Boards.Single(b => b.SubjectId == "p5").MyVotes.Funniest);
        Assert.Equal(room.Deadline, payload.Deadline);
        // Another player's view shows nothing of that vote.
        var other = View(room, 1);
        Assert.All(other.Gallery!, board => Assert.Null(board.MyVotes.Funniest));
        Assert.Equal(new VotesLeftDto(3, 3), other.VotesLeft);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R13")]
    public void When_gallery_voting_starts_each_player_is_sent_their_gallery()
    {
        var room = Building(9);
        room.TakeEvents();
        foreach (var board in room.Match!.Boards.ToList())
        {
            Assert.Null(room.PlaceCard(board.Subject, room.Match.HandOf(board.Subject)[0].Id, [Circle.Love], Now));
            Assert.Null(room.SubmitBoard(board.Subject, Now));
        }

        var messages = ViewBuilder.Translate(room, room.TakeEvents());

        Assert.Equal(9, messages.Count(m => m.Name == "VotingGalleryShown"));
        Assert.DoesNotContain(messages, m => m.Name == "VotingBoardShown");
        var phase = (PhaseChangedEvent)messages.Single(m => m.Name == "PhaseChanged").Payload;
        Assert.Equal(("Voting", Now.AddSeconds(180)), (phase.Phase, phase.Deadline));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R1")]
    public void The_start_of_a_match_says_which_variant_is_played()
    {
        var room = Lobby(2);
        Assert.Null(room.StartMatch(P(0), Now));

        var phase = (PhaseChangedEvent)ViewBuilder.Translate(room, room.TakeEvents()).Single(m => m.Name == "PhaseChanged").Payload;

        Assert.Equal(("Writing", "Duo"), (phase.Phase, phase.Variant));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R16")]
    public void In_a_large_group_the_reveal_carries_its_timer_and_says_when_the_host_pauses_it()
    {
        var room = Voting(9);
        Assert.True(room.AdvanceIfDue(_random, Now.AddSeconds(180)));
        var started = ViewBuilder.Translate(room, room.TakeEvents());
        var first = (BoardRevealedEvent)started.Single(m => m.Name == "BoardRevealed").Payload;
        Assert.Equal(Now.AddSeconds(195), first.Deadline);
        Assert.False(View(room, 3).RevealPaused);

        Assert.Null(room.PauseReveal(P(0), true, Now.AddSeconds(185)));
        var paused = Assert.Single(ViewBuilder.Translate(room, room.TakeEvents()));

        Assert.Equal("RevealPauseChanged", paused.Name);
        Assert.Null(paused.To);
        Assert.Equal(new RevealPauseChangedEvent(room.Version, true, null), paused.Payload);
        Assert.True(View(room, 3).RevealPaused);
        Assert.Null(View(room, 3).Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R19")]
    public void A_board_that_is_passed_over_is_not_counted_or_shown_at_the_reveal_or_with_the_scores()
    {
        var room = Building(4);
        room.MarkConnection(P(3), false, _random, Now);
        foreach (var seat in new[] { 0, 1, 2 })
        {
            Assert.Null(room.PlaceCard(P(seat), room.Match!.HandOf(P(seat))[0].Id, [Circle.Love], Now));
            Assert.Null(room.SubmitBoard(P(seat), Now));
        }
        for (var board = 1; board <= 3; board++) Assert.True(room.AdvanceIfDue(_random, Now.AddSeconds(45 * board)));
        Assert.Equal(Phase.Reveal, room.Phase);

        Assert.Equal((1, 3), (View(room, 0).Reveal!.BoardNumber, View(room, 0).Reveal!.BoardCount));
        Assert.Null(room.NextReveal(P(0), Now));
        Assert.Null(room.NextReveal(P(0), Now));
        Assert.Equal(("p2", 3, 3), (View(room, 0).Reveal!.SubjectId, View(room, 0).Reveal!.BoardNumber, View(room, 0).Reveal!.BoardCount));
        Assert.Equal(["p0", "p1", "p2"], View(room, 0).Boards.Select(b => b.SubjectId));

        Assert.Null(room.NextReveal(P(0), Now));
        Assert.Equal("Scores", View(room, 0).Phase);
        Assert.Equal(["p0", "p1", "p2"], View(room, 0).Boards.Select(b => b.SubjectId));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R23")]
    public void The_leaderboard_gives_each_players_cards_written_and_points_for_each_card()
    {
        var room = Voting(2);
        var card = room.Match!.BoardOf(P(0))[0];
        Assert.Null(room.CastVote(P(0), P(0), VoteCategory.Funniest, card.Id, Now));
        Assert.True(room.AdvanceIfDue(_random, Now.AddSeconds(45)));
        Assert.Null(room.NextReveal(P(0), Now));
        Assert.Null(room.NextReveal(P(0), Now));

        var rows = View(room, 0).Scores!.Leaderboard;

        // Each wrote 8 cards and 4 of them were chosen, each in one circle. Ben's also got a star worth 2.
        var ben = rows.Single(r => r.PlayerId == "p1");
        var ana = rows.Single(r => r.PlayerId == "p0");
        Assert.Equal((6, 8, 0.8), (ben.Total, ben.CardsWritten, ben.PointsPerCard));
        Assert.Equal((4, 8, 0.5), (ana.Total, ana.CardsWritten, ana.PointsPerCard));
        // In Duo the author of an award is always named (IKI-40-R7).
        Assert.Equal("p1", View(room, 0).Scores!.Awards.Funniest.Single().AuthorId);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R23")]
    public void A_player_who_wrote_no_card_has_no_points_for_each_card()
    {
        var room = Lobby(3);
        Assert.Null(room.StartMatch(P(0), Now));
        Assert.True(room.AdvanceIfDue(_random, Now.AddMinutes(6)));
        while (room.Phase is Phase.Building or Phase.Voting) Assert.True(room.AdvanceIfDue(_random, Now.AddHours(1)));
        while (room.Phase == Phase.Reveal) Assert.Null(room.NextReveal(P(0), Now));

        Assert.All(View(room, 0).Scores!.Leaderboard, row => Assert.Equal((0, 0.0), (row.CardsWritten, row.PointsPerCard)));
    }
}

/// <summary>The variants through the hub, as a client meets them.</summary>
public sealed class VariantHubTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public VariantHubTests(WebApplicationFactory<Program> factory) => _factory = factory.WithWebHostBuilder(host => host.UseSetting("environment", "Development"));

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
        connection.On<System.Text.Json.JsonElement>("RevealPauseChanged", _ => { });
        connection.On<System.Text.Json.JsonElement>("VotingGalleryShown", _ => { });
        await connection.StartAsync();
        return player;
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R1")]
    [Trait("Requirement", "IKI-40-R6")]
    public async Task Two_players_start_a_Duo_match_through_the_hub_and_each_is_given_8_slots()
    {
        await using var ana = await Connect();
        await using var ben = await Connect();
        var created = await ana.Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana");
        Assert.True((await ben.Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, "Ben")).Ok);

        Assert.True((await ana.Send("StartMatch")).Ok);

        var phase = await ben.Latest("PhaseChanged");
        Assert.Equal("Duo", phase.GetProperty("variant").GetString());
        Assert.Equal(8, (await ana.Latest("SlotsAssigned")).GetProperty("slots").GetArrayLength());
        Assert.Equal(8, (await ben.Latest("SlotsAssigned")).GetProperty("slots").GetArrayLength());
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R16")]
    public async Task Pausing_the_reveal_is_a_hub_command_refused_outside_the_reveal_of_a_large_group()
    {
        await using var ana = await Connect();
        await using var ben = await Connect();
        var created = await ana.Hub.InvokeAsync<RoomResult>("CreateRoom", "Ana");
        Assert.True((await ben.Hub.InvokeAsync<RoomResult>("JoinRoom", created.RoomCode, "Ben")).Ok);

        Assert.Equal("NotHost", (await ben.Send("SetRevealPaused", true)).ErrorCode);
        Assert.Equal("WrongPhase", (await ana.Send("SetRevealPaused", true)).ErrorCode);
    }
}
