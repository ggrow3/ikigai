// Requirements: IKI-14-R1, IKI-14-R5, IKI-14-R6, IKI-19-R4, IKI-19-R5, IKI-19-R7, IKI-19-R8, IKI-19-R9, IKI-19-R10, IKI-20-R1, IKI-20-R3,
// IKI-20-R4, IKI-20-R5, IKI-20-R7, IKI-20-R8, IKI-20-R9, IKI-20-R10, IKI-21-R1, IKI-21-R3, IKI-21-R4, IKI-21-R5, IKI-21-R6, IKI-21-R8,
// IKI-21-R9, IKI-23-R1, IKI-23-R3, IKI-23-R7, IKI-25-R8, IKI-34-R4, IKI-34-R6, IKI-34-R7
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

public class WritingTests
{
    [Fact]
    [Trait("Requirement", "IKI-19-R4")]
    public void An_author_saves_text_in_their_own_slot()
    {
        var room = Writing();
        var slot = room.Match!.Slots.First(s => s.Author == P(1));
        Ok(room.SaveSlot(P(1), slot.Id, "  Fixing   wifi ", Now));
        Assert.Equal("Fixing wifi", room.Match.Slots.Single(s => s.Id == slot.Id).Text);
        Assert.Equal(P(1), Assert.IsType<SlotSaved>(Assert.Single(room.TakeEvents())).Author);
        Assert.Equal((1, 12), room.Match.SlotProgress(P(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-19-R9")]
    public void A_slot_of_another_author_is_refused_and_unchanged()
    {
        var room = Writing();
        var slot = room.Match!.Slots.First(s => s.Author == P(1));
        Refused(ErrorCode.NotYourSlot, room.SaveSlot(P(2), slot.Id, "Forged", Now));
        Refused(ErrorCode.NotYourSlot, room.SaveSlot(P(2), "no-such-slot", "Forged", Now));
        Assert.Equal("", room.Match.Slots.Single(s => s.Id == slot.Id).Text);
        Assert.Empty(room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-19-R5")]
    public void Slot_text_follows_the_card_text_rules_and_can_be_cleared()
    {
        var room = Writing();
        var slot = room.Match!.Slots.First(s => s.Author == P(1));
        Refused(ErrorCode.TextInvalid, room.SaveSlot(P(1), slot.Id, new string('x', 81), Now));
        Ok(room.SaveSlot(P(1), slot.Id, new string('x', 80), Now));
        Ok(room.SaveSlot(P(1), slot.Id, "   ", Now));
        Assert.Equal("", room.Match.Slots.Single(s => s.Id == slot.Id).Text);
    }

    [Fact]
    [Trait("Requirement", "IKI-19-R7")]
    public void A_ready_author_can_still_edit_and_can_change_their_mind()
    {
        var room = Writing();
        var slot = room.Match!.Slots.First(s => s.Author == P(1));
        Ok(room.SetReady(P(1), true, Random(), Now));
        Assert.True(room.Players[1].Ready);
        Ok(room.SaveSlot(P(1), slot.Id, "Still editing", Now));
        Ok(room.SetReady(P(1), false, Random(), Now));
        Assert.False(room.Players[1].Ready);
        Assert.Equal(Phase.Writing, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R5")]
    public void Building_starts_at_once_when_the_last_connected_player_is_ready()
    {
        var room = Writing();
        Ok(room.SaveSlot(P(0), room.Match!.Slots.First(s => s.Author == P(0)).Id, "Fixing wifi", Now));
        room.MarkConnection(P(3), false, Random(), Now);
        Ok(room.SetReady(P(0), true, Random(), Now));
        Ok(room.SetReady(P(1), true, Random(), Now));
        Assert.Equal(Phase.Writing, room.Phase);
        room.TakeEvents();
        Ok(room.SetReady(P(2), true, Random(), Now.AddMinutes(2)));
        Assert.Equal(Phase.Building, room.Phase);
        Assert.Equal(Now.AddMinutes(5), room.Deadline);
        Assert.Equal([typeof(PlayerReadyChanged), typeof(PhaseAdvanced), typeof(HandsDealt)], room.TakeEvents().Select(e => e.GetType()));
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R6")]
    public void When_the_writing_time_ends_only_the_filled_slots_become_cards()
    {
        var room = Writing();
        foreach (var slot in room.Match!.Slots.Where(s => s.Author == P(1)).Take(9).ToList()) Ok(room.SaveSlot(P(1), slot.Id, $"Card {slot.Id}", Now));
        Assert.False(room.AdvanceIfDue(Random(), Now.AddMinutes(6).AddSeconds(-1)));
        var version = room.Version;
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(6)));
        Assert.Equal(Phase.Building, room.Phase);
        Assert.Equal(version + 1, room.Version);
        Assert.Equal(9, room.Match.Cards.Count);
        Assert.All(room.Match.Cards, card => Assert.Equal(P(1), card.Author));
    }

    [Fact]
    [Trait("Requirement", "IKI-19-R8")]
    public void A_card_keeps_its_slots_subject_and_circle_and_starts_unchosen()
    {
        var room = Writing();
        var slot = room.Match!.Slots.First(s => s.Author == P(1) && s.Subject == P(2));
        Ok(room.SaveSlot(P(1), slot.Id, "Fixing wifi", Now));
        room.AdvanceIfDue(Random(), Now.AddMinutes(6));
        var card = Assert.Single(room.Match.Cards);
        Assert.Equal((P(1), P(2), slot.Circle, "Fixing wifi", false), (card.Author, card.Subject, card.SuggestedCircle, card.Text.Value, card.IsChosen));
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R1")]
    public void Writing_commands_are_refused_in_every_other_phase()
    {
        foreach (var room in new[] { Lobby(), Building(), Voting(), Reveal(), Scores() })
        {
            Refused(ErrorCode.WrongPhase, room.SaveSlot(P(1), "s1", "Late", Now));
            Refused(ErrorCode.WrongPhase, room.SetReady(P(1), true, Random(), Now));
        }
    }
}

public class BuildingTests
{
    [Fact]
    [Trait("Requirement", "IKI-20-R1")]
    public void Each_player_is_dealt_the_cards_written_about_them_in_an_order_the_random_source_decides()
    {
        var room = Building();
        Assert.Equal(48, room.Match!.Cards.Count);
        foreach (var player in room.Players)
        {
            var hand = room.Match.HandOf(player.Id);
            Assert.Equal(12, hand.Count);
            Assert.All(hand, card => Assert.Equal(player.Id, card.Subject));
            Assert.All(hand, card => Assert.NotEqual(player.Id, card.Author));
        }
        var another = Writing();
        foreach (var slot in another.Match!.Slots.ToList()) another.SaveSlot(slot.Author, slot.Id, $"About {slot.Subject.Value} from {slot.Author.Value} {slot.Id}", Now);
        foreach (var player in another.Players.ToList()) another.SetReady(player.Id, true, Random(99), Now);
        Assert.NotEqual(room.Match.HandOf(P(0)).Select(c => c.Text.Value), another.Match.HandOf(P(0)).Select(c => c.Text.Value));
        Assert.Equal(room.Match.HandOf(P(0)).Select(c => c.Text.Value).Order(), another.Match.HandOf(P(0)).Select(c => c.Text.Value).Order());
    }

    [Theory]
    [Trait("Requirement", "IKI-20-R4")]
    [InlineData(50, 6)]
    [InlineData(25, 3)]
    [InlineData(100, 12)]
    [InlineData(30, 4)]
    public void The_choice_limit_is_the_share_of_the_hand_rounded_up(int percent, int limit)
    {
        var room = Building(4, MatchSettings.Default with { ChoicePercent = percent });
        Assert.All(room.Match!.Boards, board => Assert.Equal(limit, board.ChoiceLimit));
    }

    [Fact]
    [Trait("Requirement", "IKI-20-R3")]
    public void Setting_circles_chooses_a_card_and_clearing_them_unchooses_it()
    {
        var room = Building();
        var card = room.Match!.HandOf(P(1))[0];
        Ok(room.PlaceCard(P(1), card.Id, [Circle.Paid, Circle.Love], Now));
        Assert.True(card.IsChosen);
        Assert.Equal("love+paid", card.Circles!.Key);
        Assert.Equal(P(1), Assert.IsType<CardPlaced>(Assert.Single(room.TakeEvents())).Subject);
        Ok(room.PlaceCard(P(1), card.Id, [Circle.Good], Now));
        Assert.Equal("good", card.Circles!.Key);
        Ok(room.PlaceCard(P(1), card.Id, [], Now));
        Assert.False(card.IsChosen);
        Assert.Empty(room.Match.BoardOf(P(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-20-R5")]
    public void A_choice_beyond_the_limit_is_refused_and_the_board_is_unchanged()
    {
        var room = Building();
        var hand = room.Match!.HandOf(P(1));
        foreach (var card in hand.Take(6)) Ok(room.PlaceCard(P(1), card.Id, [Circle.Love], Now));
        room.TakeEvents();
        var version = room.Version;
        Refused(ErrorCode.ChoiceLimitReached, room.PlaceCard(P(1), hand[6].Id, [Circle.Love], Now));
        Assert.Equal(6, room.Match.BoardOf(P(1)).Count);
        Assert.Equal(version, room.Version);
        Assert.Empty(room.TakeEvents());
        // Changing a chosen card, and clearing one to choose another, are both fine.
        Ok(room.PlaceCard(P(1), hand[0].Id, [Circle.Love, Circle.Good], Now));
        Ok(room.PlaceCard(P(1), hand[0].Id, [], Now));
        Ok(room.PlaceCard(P(1), hand[6].Id, [Circle.Love], Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-20-R9")]
    public void A_card_written_about_someone_else_is_refused()
    {
        var room = Building();
        var card = room.Match!.HandOf(P(2))[0];
        Refused(ErrorCode.NotYourCard, room.PlaceCard(P(1), card.Id, [Circle.Love], Now));
        Refused(ErrorCode.NotYourCard, room.PlaceCard(P(1), "no-such-card", [Circle.Love], Now));
        Assert.False(card.IsChosen);
    }

    [Fact]
    [Trait("Requirement", "IKI-20-R7")]
    public void A_submitted_board_is_locked()
    {
        var room = Building();
        var hand = room.Match!.HandOf(P(1));
        Ok(room.PlaceCard(P(1), hand[0].Id, [Circle.Love], Now));
        Ok(room.SubmitBoard(P(1), Now));
        Assert.True(room.Match.Boards.Single(b => b.Subject == P(1)).Submitted);
        Assert.Contains(room.TakeEvents(), e => e is BoardSubmitted { Subject: var subject } && subject == P(1));
        Refused(ErrorCode.WrongPhase, room.PlaceCard(P(1), hand[1].Id, [Circle.Love], Now));
        Assert.Single(room.Match.BoardOf(P(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R5")]
    public void Voting_starts_at_once_when_the_last_board_is_submitted()
    {
        var room = Building();
        foreach (var player in room.Players.ToList())
        {
            Assert.Equal(Phase.Building, room.Phase);
            Ok(room.PlaceCard(player.Id, room.Match!.HandOf(player.Id)[0].Id, [Circle.Love], Now));
            Ok(room.SubmitBoard(player.Id, Now));
        }
        Assert.Equal(Phase.Voting, room.Phase);
        Assert.Equal(P(0), room.Match!.VotingSubject);
        Assert.Equal(Now.AddSeconds(45), room.Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-20-R8")]
    public void When_the_building_time_ends_the_cards_chosen_so_far_form_the_board()
    {
        var room = Building();
        Ok(room.PlaceCard(P(1), room.Match!.HandOf(P(1))[0].Id, [Circle.Love, Circle.Needs], Now));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(3)));
        Assert.Equal(Phase.Voting, room.Phase);
        Assert.All(room.Match.Boards, board => Assert.True(board.Submitted));
        Assert.Equal("love+needs", Assert.Single(room.Match.BoardOf(P(1))).Circles!.Key);
        // Ben's is the only board with a chosen card, so it is the only one voted on (IKI-21-R1).
        Assert.Equal([P(1)], room.Match.VotingOrder);
    }

    [Fact]
    [Trait("Requirement", "IKI-20-R10")]
    public void A_player_with_an_empty_hand_counts_as_submitted_and_the_match_goes_on()
    {
        var room = Writing();
        foreach (var slot in room.Match!.Slots.Where(s => s.Subject != P(3)).ToList()) Ok(room.SaveSlot(slot.Author, slot.Id, $"Card {slot.Id}", Now));
        foreach (var player in room.Players.ToList()) Ok(room.SetReady(player.Id, true, Random(), Now));
        Assert.Empty(room.Match.HandOf(P(3)));
        var board = room.Match.Boards.Single(b => b.Subject == P(3));
        Assert.True(board.Submitted);
        Assert.Equal(0, board.ChoiceLimit);
    }

    [Fact]
    public void A_match_with_no_cards_at_all_goes_straight_to_the_reveal()
    {
        var room = Writing();
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(6)));
        Assert.Equal(Phase.Reveal, room.Phase);
    }
}

public class VotingTests
{
    [Fact]
    [Trait("Requirement", "IKI-21-R1")]
    public void Boards_are_voted_on_one_at_a_time_in_seat_order()
    {
        var room = Voting();
        Assert.Equal([P(0), P(1), P(2), P(3)], room.Match!.VotingOrder);
        Assert.Equal(P(0), room.Match.VotingSubject);
        Assert.Equal(6, room.Match.BoardOf(P(0)).Count);
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R3")]
    public void Every_player_including_the_subject_has_one_vote_in_each_category()
    {
        var room = Voting();
        var board = room.Match!.BoardOf(P(0));
        Ok(room.CastVote(P(0), P(0), VoteCategory.Funniest, board[0].Id, Now));
        Ok(room.CastVote(P(0), P(0), VoteCategory.Accurate, board[0].Id, Now));
        Assert.Equal(2, room.Match.Votes.Count);
        Assert.Equal([P(0), P(1), P(2), P(3)], room.Match.ExpectedVoters(P(0)));
        Assert.Equal(1, room.Match.VotersDone(P(0)));
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R4")]
    public void A_later_vote_replaces_the_earlier_one_in_the_same_category()
    {
        var room = Voting();
        var board = room.Match!.BoardOf(P(0));
        Ok(room.CastVote(P(0), P(0), VoteCategory.Funniest, board[0].Id, Now));
        Ok(room.CastVote(P(0), P(0), VoteCategory.Funniest, board[1].Id, Now));
        var vote = Assert.Single(room.Match.Votes);
        Assert.Equal((P(0), P(0), VoteCategory.Funniest, board[1].Id), (vote.Voter, vote.Subject, vote.Category, vote.Card));
        Assert.Equal(2, room.TakeEvents().Count(e => e is VoteCast));
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R5")]
    public void A_vote_for_a_card_the_voter_wrote_is_refused()
    {
        var room = Voting();
        var mine = room.Match!.BoardOf(P(0)).First(c => c.Author == P(1));
        Refused(ErrorCode.OwnCardVote, room.CastVote(P(1), P(0), VoteCategory.Funniest, mine.Id, Now));
        Assert.Empty(room.Match.Votes);
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R9")]
    public void A_vote_for_a_card_that_is_not_on_the_board_being_shown_is_refused()
    {
        var room = Voting();
        var elsewhere = room.Match!.BoardOf(P(1))[0];
        var unchosen = room.Match.HandOf(P(0)).First(c => !c.IsChosen);
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(2), P(0), VoteCategory.Funniest, elsewhere.Id, Now));
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(2), P(1), VoteCategory.Funniest, elsewhere.Id, Now));
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(2), P(0), VoteCategory.Funniest, unchosen.Id, Now));
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(2), P(0), VoteCategory.Funniest, "no-such-card", Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R8")]
    public void The_next_board_is_shown_as_soon_as_every_expected_vote_is_in()
    {
        var room = Voting();
        var board = room.Match!.BoardOf(P(0));
        foreach (var voter in new[] { P(0), P(1), P(2), P(3) })
        {
            Assert.Equal(P(0), room.Match.VotingSubject);
            var card = board.First(c => c.Author != voter);
            Ok(room.CastVote(voter, P(0), VoteCategory.Funniest, card.Id, Now.AddSeconds(10)));
            Ok(room.CastVote(voter, P(0), VoteCategory.Accurate, card.Id, Now.AddSeconds(10)));
        }
        Assert.Equal(P(1), room.Match.VotingSubject);
        Assert.Equal(Now.AddSeconds(55), room.Deadline);
        Assert.Contains(room.TakeEvents(), e => e is VotingBoardAdvanced);
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R8")]
    public void When_a_boards_time_ends_the_next_board_is_shown_and_after_the_last_the_reveal()
    {
        var room = Voting();
        for (var board = 1; board < 4; board++)
        {
            Assert.True(room.AdvanceIfDue(Random(), room.Deadline!.Value));
            Assert.Equal(P(board), room.Match!.VotingSubject);
        }
        Assert.True(room.AdvanceIfDue(Random(), room.Deadline!.Value));
        Assert.Equal(Phase.Reveal, room.Phase);
        Assert.Null(room.Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-21-R6")]
    public void A_player_who_wrote_every_card_on_a_board_is_not_waited_for()
    {
        var room = Building(3);
        // Ana keeps only cards Ben wrote, so Ben has nothing to vote for on her board.
        foreach (var card in room.Match!.HandOf(P(0)).Where(c => c.Author == P(1)).Take(2)) Ok(room.PlaceCard(P(0), card.Id, [Circle.Love], Now));
        foreach (var player in room.Players.ToList()) Ok(room.SubmitBoard(player.Id, Now));
        Assert.Equal(P(0), room.Match.VotingSubject);
        Assert.Equal([P(0), P(2)], room.Match.ExpectedVoters(P(0)));
        var chosen = room.Match.BoardOf(P(0))[0];
        foreach (var voter in new[] { P(0), P(2) })
            foreach (var category in Enum.GetValues<VoteCategory>()) Ok(room.CastVote(voter, P(0), category, chosen.Id, Now));
        Assert.Equal(Phase.Reveal, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-25-R8")]
    public void The_host_removes_a_card_and_its_votes_are_discarded()
    {
        var room = Voting();
        var card = room.Match!.BoardOf(P(0)).First(c => c.Author != P(2));
        Ok(room.CastVote(P(2), P(0), VoteCategory.Funniest, card.Id, Now));
        room.TakeEvents();
        Refused(ErrorCode.NotHost, room.RemoveCard(P(1), card.Id, Now));
        Refused(ErrorCode.CardNotOnBoard, room.RemoveCard(P(0), "no-such-card", Now));
        Ok(room.RemoveCard(P(0), card.Id, Now));
        Assert.True(card.Removed);
        Assert.DoesNotContain(card, room.Match.BoardOf(P(0)));
        Assert.Empty(room.Match.Votes);
        Assert.Equal(card.Id, Assert.IsType<CardRemoved>(Assert.Single(room.TakeEvents())).Card);
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(2), P(0), VoteCategory.Funniest, card.Id, Now));
        Refused(ErrorCode.WrongPhase, Building().RemoveCard(P(0), card.Id, Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R1")]
    public void Building_and_voting_commands_are_refused_outside_their_phase()
    {
        Refused(ErrorCode.WrongPhase, Writing().PlaceCard(P(1), "c1", [Circle.Love], Now));
        Refused(ErrorCode.WrongPhase, Voting().PlaceCard(P(1), "c1", [Circle.Love], Now));
        Refused(ErrorCode.WrongPhase, Voting().SubmitBoard(P(1), Now));
        Refused(ErrorCode.WrongPhase, Building().CastVote(P(1), P(0), VoteCategory.Funniest, "c1", Now));
        Refused(ErrorCode.WrongPhase, Reveal().CastVote(P(1), P(0), VoteCategory.Funniest, "c1", Now));
        Refused(ErrorCode.WrongPhase, Voting().NextReveal(P(0), Now));
    }
}

public class RevealAndScoresTests
{
    [Fact]
    [Trait("Requirement", "IKI-23-R1")]
    public void The_reveal_starts_with_the_first_players_board()
    {
        var room = Voting();
        while (room.Phase == Phase.Voting) room.AdvanceIfDue(Random(), room.Deadline!.Value);
        Assert.Equal([typeof(PhaseAdvanced), typeof(BoardRevealed)], room.TakeEvents().TakeLast(2).Select(e => e.GetType()));
        Assert.Equal(0, room.Match!.RevealIndex);
        Assert.Equal(P(0), room.Match.RevealSubject);
    }

    [Fact]
    [Trait("Requirement", "IKI-23-R3")]
    public void The_host_reveals_each_board_in_seat_order_and_then_the_scores()
    {
        var room = Reveal();
        Refused(ErrorCode.NotHost, room.NextReveal(P(1), Now));
        for (var seat = 1; seat < 4; seat++)
        {
            Ok(room.NextReveal(P(0), Now));
            Assert.Equal(P(seat), room.Match!.RevealSubject);
            Assert.IsType<BoardRevealed>(Assert.Single(room.TakeEvents()));
        }
        Ok(room.NextReveal(P(0), Now));
        Assert.Equal(Phase.Scores, room.Phase);
        Assert.Equal([typeof(PhaseAdvanced), typeof(MatchScored)], room.TakeEvents().Select(e => e.GetType()));
        Assert.NotNull(room.Match!.Scoreboard);
        Refused(ErrorCode.WrongPhase, room.NextReveal(P(0), Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-23-R7")]
    public void A_card_removed_at_the_reveal_earns_nothing()
    {
        var kept = Scores().Match!.Scoreboard!;
        var room = Reveal();
        var card = room.Match!.BoardOf(P(0)).First(c => room.Match.Votes.Any(v => v.Card == c.Id));
        Ok(room.RemoveCard(P(0), card.Id, Now));
        for (var board = 0; board < 4; board++) Ok(room.NextReveal(P(0), Now));
        var after = room.Match.Scoreboard!;
        Assert.True(after.Lines.Single(l => l.Player == card.Author).Total < kept.Lines.Single(l => l.Player == card.Author).Total);
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R1")]
    public void A_match_never_moves_backwards()
    {
        var room = Scores();
        Refused(ErrorCode.WrongPhase, room.StartMatch(P(0), Now));
        Refused(ErrorCode.WrongPhase, room.SetReady(P(0), true, Random(), Now));
        Refused(ErrorCode.WrongPhase, room.SubmitBoard(P(0), Now));
        Assert.False(room.AdvanceIfDue(Random(), Now.AddDays(1)));
        Assert.Equal(Phase.Scores, room.Phase);
    }
}
