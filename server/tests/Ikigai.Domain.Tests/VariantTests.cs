// Requirements: IKI-40-R1, IKI-40-R6, IKI-40-R8, IKI-40-R9, IKI-40-R11, IKI-40-R12, IKI-40-R13, IKI-40-R14, IKI-40-R15, IKI-40-R16, IKI-40-R19,
// IKI-40-R20, IKI-40-R21, IKI-40-R23
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

public class DuoTests
{
    [Fact]
    [Trait("Requirement", "IKI-40-R1")]
    [Trait("Requirement", "IKI-40-R6")]
    public void Two_players_play_the_Duo_variant_and_each_writes_8_cards_about_the_other_2_for_each_circle()
    {
        var room = Writing(2);

        Assert.Equal(Variant.Duo, room.Match!.Variant);
        Assert.Equal(16, room.Match.Slots.Count);
        foreach (var (author, subject) in new[] { (P(0), P(1)), (P(1), P(0)) })
        {
            var slots = room.Match.Slots.Where(s => s.Author == author).ToList();
            Assert.Equal(8, slots.Count);
            Assert.All(slots, slot => Assert.Equal(subject, slot.Subject));
            foreach (var circle in Enum.GetValues<Circle>()) Assert.Equal(2, slots.Count(s => s.Circle == circle));
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R8")]
    public void In_Duo_voting_both_boards_are_open_at_once_under_one_timer()
    {
        var room = Voting(2);

        Assert.Equal(Phase.Voting, room.Phase);
        Assert.Null(room.Match!.VotingSubject);
        Assert.Equal([P(0), P(1)], room.Match.OpenBoards);
        Assert.Equal(Now.AddSeconds(45), room.Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R8")]
    public void In_Duo_a_player_gives_stars_on_their_own_board_and_not_on_the_others()
    {
        var room = Voting(2);
        var mine = room.Match!.BoardOf(P(0))[0];
        var theirs = room.Match.BoardOf(P(1))[0];

        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(0), P(1), VoteCategory.Funniest, theirs.Id, Now));
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(0), P(0), VoteCategory.Funniest, theirs.Id, Now));
        Ok(room.CastVote(P(0), P(0), VoteCategory.Funniest, mine.Id, Now));

        Assert.Equal(1, room.Match.VotesFor(mine.Id, VoteCategory.Funniest));
        Assert.Equal(Phase.Voting, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R8")]
    public void In_Duo_the_reveal_starts_as_soon_as_both_players_have_given_both_stars()
    {
        var room = Voting(2);
        foreach (var player in new[] { P(0), P(1) })
        {
            var card = room.Match!.BoardOf(player)[0];
            Ok(room.CastVote(player, player, VoteCategory.Funniest, card.Id, Now));
            Assert.Equal(Phase.Voting, room.Phase);
            Ok(room.CastVote(player, player, VoteCategory.Accurate, card.Id, Now));
        }

        Assert.Equal(Phase.Reveal, room.Phase);
        Assert.Equal(P(0), room.Match!.RevealSubject);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R8")]
    public void In_Duo_the_reveal_starts_when_the_voting_time_ends_with_the_stars_given_so_far()
    {
        var room = Voting(2);
        var card = room.Match!.BoardOf(P(0))[0];
        Ok(room.CastVote(P(0), P(0), VoteCategory.Accurate, card.Id, Now));

        Assert.False(room.AdvanceIfDue(Random(), Now.AddSeconds(44)));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddSeconds(45)));

        Assert.Equal(Phase.Reveal, room.Phase);
        Assert.Single(room.Match.Votes);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R9")]
    public void In_Duo_a_star_scores_as_one_vote_for_the_player_who_wrote_the_card()
    {
        var room = Voting(2);
        var card = room.Match!.BoardOf(P(0))[0];
        Ok(room.CastVote(P(0), P(0), VoteCategory.Funniest, card.Id, Now));
        Ok(room.CastVote(P(0), P(0), VoteCategory.Accurate, card.Id, Now));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddSeconds(45)));
        Ok(room.NextReveal(P(0), Now));
        Ok(room.NextReveal(P(0), Now));

        Assert.Equal(Phase.Scores, room.Phase);
        var ben = room.Match.Scoreboard!.Lines.Single(l => l.Player == P(1));
        var ana = room.Match.Scoreboard.Lines.Single(l => l.Player == P(0));
        Assert.Equal(P(1), card.Author);
        Assert.Equal((2, 2), (ben.FromFunniest, ben.FromAccurate));
        Assert.Equal((0, 0), (ana.FromFunniest, ana.FromAccurate));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R21")]
    public void A_Standard_match_that_falls_to_two_players_stays_Standard()
    {
        var room = Voting(3);
        room.MarkConnection(P(2), false, Random(), Now);

        Assert.Equal(Variant.Standard, room.Match!.Variant);
        Assert.NotNull(room.Match.VotingSubject);
        Assert.Equal([room.Match.VotingSubject!.Value], room.Match.OpenBoards);
    }
}

public class LargeGroupTests
{
    [Theory]
    [Trait("Requirement", "IKI-40-R1")]
    [Trait("Requirement", "IKI-40-R11")]
    [Trait("Requirement", "IKI-40-R12")]
    [InlineData(9)]
    [InlineData(11)]
    [InlineData(16)]
    public void In_a_large_group_every_subject_gets_12_slots_from_4_authors_and_none_from_themselves(int players)
    {
        var room = Lobby(players);
        Ok(room.StartMatch(P(0), Now, Random(3)));

        Assert.Equal(Variant.LargeGroup, room.Match!.Variant);
        Assert.Equal(players * 12, room.Match.Slots.Count);
        foreach (var player in room.Players)
        {
            var about = room.Match.Slots.Where(s => s.Subject == player.Id).ToList();
            Assert.Equal(12, about.Count);
            Assert.Equal(4, about.Select(s => s.Author).Distinct().Count());
            Assert.DoesNotContain(about, s => s.Author == player.Id);
            Assert.All(about.GroupBy(s => s.Author), group => Assert.Equal(3, group.Count()));
            Assert.Equal(12, room.Match.Slots.Count(s => s.Author == player.Id));
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R11")]
    public void Who_writes_about_whom_in_a_large_group_is_decided_by_the_random_source_and_not_by_joining_order()
    {
        List<(PlayerId, PlayerId)> Pairs(int? seed)
        {
            var room = Lobby(10);
            Ok(seed is { } s ? room.StartMatch(P(0), Now, Random(s)) : room.StartMatch(P(0), Now));
            return room.Match!.Slots.Select(slot => (slot.Author, slot.Subject)).Distinct().ToList();
        }

        // With no random source the ring follows the seats: seat 0 writes about seats 1 to 4.
        Assert.Equal([P(1), P(2), P(3), P(4)], Pairs(null).Where(p => p.Item1 == P(0)).Select(p => p.Item2));
        Assert.Equal(Pairs(3), Pairs(3));
        Assert.NotEqual(Pairs(null), Pairs(3));
    }

    [Theory]
    [Trait("Requirement", "IKI-40-R13")]
    [Trait("Requirement", "IKI-40-R15")]
    [InlineData(9, 180)]
    [InlineData(12, 240)]
    [InlineData(16, 300)]
    public void In_a_large_group_all_boards_are_voted_on_together_for_20_seconds_a_board_and_5_minutes_at_most(int players, int seconds)
    {
        var room = Voting(players);

        Assert.Equal(Phase.Voting, room.Phase);
        Assert.Null(room.Match!.VotingSubject);
        Assert.Equal(room.Players.Select(p => p.Id), room.Match.OpenBoards);
        Assert.Equal(Now.AddSeconds(seconds), room.Deadline);
    }

    /// <summary>A card on a board that a voter did not write.</summary>
    private static MatchCard CardFor(Room room, PlayerId voter, PlayerId subject) => room.Match!.BoardOf(subject).First(c => c.Author != voter);

    [Fact]
    [Trait("Requirement", "IKI-40-R13")]
    [Trait("Requirement", "IKI-40-R14")]
    public void In_a_large_group_a_player_has_3_votes_of_each_category_and_a_fourth_moves_the_earliest()
    {
        var room = Voting(12);
        // Seat 0 wrote about seats 1 to 4, so nothing on the boards of seats 5 to 8 is theirs.
        foreach (var seat in new[] { 5, 6, 7 }) Ok(room.CastVote(P(0), P(seat), VoteCategory.Funniest, CardFor(room, P(0), P(seat)).Id, Now));
        List<PlayerId> Boards(VoteCategory category) => room.Match!.Votes.Where(v => v.Voter == P(0) && v.Category == category).Select(v => v.Subject).ToList();
        Assert.Equal([P(5), P(6), P(7)], Boards(VoteCategory.Funniest));

        Ok(room.CastVote(P(0), P(8), VoteCategory.Funniest, CardFor(room, P(0), P(8)).Id, Now));

        Assert.Equal([P(6), P(7), P(8)], Boards(VoteCategory.Funniest));
        // The other category is counted on its own.
        Ok(room.CastVote(P(0), P(5), VoteCategory.Accurate, CardFor(room, P(0), P(5)).Id, Now));
        Assert.Equal([P(5)], Boards(VoteCategory.Accurate));
        Assert.Equal(3, room.Match!.VotesLeft(P(1), VoteCategory.Funniest));
        Assert.Equal(0, room.Match.VotesLeft(P(0), VoteCategory.Funniest));
        Assert.Equal(2, room.Match.VotesLeft(P(0), VoteCategory.Accurate));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R14")]
    public void In_a_large_group_a_board_gets_at_most_one_vote_of_a_category_from_a_player_and_none_for_their_own_card()
    {
        var room = Voting(12);
        var board = room.Match!.BoardOf(P(5));
        Ok(room.CastVote(P(0), P(5), VoteCategory.Funniest, board[0].Id, Now));
        Ok(room.CastVote(P(0), P(5), VoteCategory.Funniest, board[1].Id, Now));

        var given = Assert.Single(room.Match.Votes, v => v.Voter == P(0));
        Assert.Equal(board[1].Id, given.Card);

        var own = room.Match.Cards.First(c => c.IsChosen && c.Author == P(0));
        Refused(ErrorCode.OwnCardVote, room.CastVote(P(0), own.Subject, VoteCategory.Funniest, own.Id, Now));
        Refused(ErrorCode.CardNotOnBoard, room.CastVote(P(0), P(6), VoteCategory.Funniest, board[0].Id, Now));
        Assert.Single(room.Match.Votes);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R13")]
    public void In_a_large_group_the_reveal_starts_when_everyone_has_used_their_votes_or_the_time_ends()
    {
        var room = Voting(9);
        foreach (var voter in room.Players.Select(p => p.Id).ToList())
        {
            var boards = room.Players.Select(p => p.Id).Where(subject => room.Match!.BoardOf(subject).All(c => c.Author != voter)).Take(3).ToList();
            Assert.Equal(3, boards.Count);
            foreach (var subject in boards)
                foreach (var category in Enum.GetValues<VoteCategory>())
                {
                    Assert.Equal(Phase.Voting, room.Phase);
                    Ok(room.CastVote(voter, subject, category, CardFor(room, voter, subject).Id, Now));
                }
        }
        Assert.Equal(Phase.Reveal, room.Phase);

        var timed = Voting(9);
        Assert.False(timed.AdvanceIfDue(Random(), Now.AddSeconds(179)));
        Assert.True(timed.AdvanceIfDue(Random(), Now.AddSeconds(180)));
        Assert.Equal(Phase.Reveal, timed.Phase);
    }

    /// <summary>A large group at the reveal, reached by letting the voting time run out at Now.</summary>
    private static Room LargeReveal()
    {
        var room = Voting(9);
        Assert.True(room.AdvanceIfDue(Random(), Now.AddSeconds(180)));
        room.TakeEvents();
        return room;
    }

    private static readonly DateTimeOffset Start = Now.AddSeconds(180);

    [Fact]
    [Trait("Requirement", "IKI-40-R16")]
    public void In_a_large_group_the_reveal_moves_to_the_next_board_by_itself_every_15_seconds_and_then_to_the_scores()
    {
        var room = LargeReveal();
        Assert.Equal(P(0), room.Match!.RevealSubject);
        Assert.Equal(Start.AddSeconds(15), room.Deadline);

        Assert.False(room.AdvanceIfDue(Random(), Start.AddSeconds(14)));
        Assert.True(room.AdvanceIfDue(Random(), Start.AddSeconds(15)));
        Assert.Equal(P(1), room.Match.RevealSubject);
        Assert.Equal(Start.AddSeconds(30), room.Deadline);
        Assert.Contains(room.TakeEvents(), e => e is BoardRevealed);

        for (var board = 2; board < 9; board++) Assert.True(room.AdvanceIfDue(Random(), Start.AddSeconds(15 * board)));
        Assert.Equal(P(8), room.Match.RevealSubject);
        Assert.True(room.AdvanceIfDue(Random(), Start.AddSeconds(15 * 9)));

        Assert.Equal(Phase.Scores, room.Phase);
        Assert.Null(room.Deadline);
        Assert.NotNull(room.Match.Scoreboard);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R16")]
    public void In_a_large_group_the_host_can_pause_the_reveal_and_carry_on_and_can_skip_ahead()
    {
        var room = LargeReveal();
        Refused(ErrorCode.NotHost, room.PauseReveal(P(1), true, Start));

        Ok(room.PauseReveal(P(0), true, Start.AddSeconds(5)));
        Assert.True(room.RevealPaused);
        Assert.Null(room.Deadline);
        Assert.False(room.AdvanceIfDue(Random(), Start.AddMinutes(10)));
        Assert.Equal(P(0), room.Match!.RevealSubject);

        // While paused the host still moves on by hand, and the reveal stays paused.
        Ok(room.NextReveal(P(0), Start.AddMinutes(10)));
        Assert.Equal(P(1), room.Match.RevealSubject);
        Assert.Null(room.Deadline);

        Ok(room.PauseReveal(P(0), false, Start.AddMinutes(11)));
        Assert.False(room.RevealPaused);
        Assert.Equal(Start.AddMinutes(11).AddSeconds(15), room.Deadline);

        // Skipping ahead gives the next board its full 15 seconds.
        Ok(room.NextReveal(P(0), Start.AddMinutes(11).AddSeconds(3)));
        Assert.Equal(P(2), room.Match.RevealSubject);
        Assert.Equal(Start.AddMinutes(11).AddSeconds(18), room.Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R16")]
    public void The_reveal_of_a_Standard_match_has_no_timer_and_cannot_be_paused()
    {
        var room = Reveal(4);

        Assert.Null(room.Deadline);
        Refused(ErrorCode.WrongPhase, room.PauseReveal(P(0), true, Now));
        Refused(ErrorCode.WrongPhase, Voting(9).PauseReveal(P(0), true, Now));
        Assert.False(room.AdvanceIfDue(Random(), Now.AddHours(1)));
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R16")]
    public void A_paused_reveal_is_still_paused_after_the_room_is_written_down_and_read_back()
    {
        var room = LargeReveal();
        Ok(room.PauseReveal(P(0), true, Start));

        var back = Room.Restore(room.ToState());

        Assert.True(back.RevealPaused);
        Assert.Null(back.Deadline);
        Assert.Equal(Variant.LargeGroup, back.Match!.Variant);
    }
}

public class ChangingNumbersTests
{
    [Fact]
    [Trait("Requirement", "IKI-40-R20")]
    public void A_subject_with_fewer_than_4_cards_may_choose_their_whole_hand()
    {
        var room = Writing(4);
        var aboutBen = room.Match!.Slots.Where(s => s.Subject == P(1)).Take(3).ToList();
        var aboutCy = room.Match.Slots.Where(s => s.Subject == P(2)).Take(4).ToList();
        foreach (var slot in aboutBen.Concat(aboutCy)) Ok(room.SaveSlot(slot.Author, slot.Id, "A card", Now));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(6)));

        Assert.Equal(3, room.Match.BoardFor(P(1))!.ChoiceLimit);
        // Four cards is not fewer than four: the usual half applies.
        Assert.Equal(2, room.Match.BoardFor(P(2))!.ChoiceLimit);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R19")]
    public void A_player_absent_at_the_end_of_building_with_no_cards_placed_is_passed_over_in_voting_and_in_the_reveal()
    {
        var room = Building(4);
        room.MarkConnection(P(3), false, Random(), Now);
        foreach (var subject in new[] { P(0), P(1), P(2) })
        {
            Ok(room.PlaceCard(subject, room.Match!.HandOf(subject)[0].Id, [Circle.Love], Now));
            Ok(room.SubmitBoard(subject, Now));
        }

        Assert.Equal(Phase.Voting, room.Phase);
        Assert.Equal([P(0), P(1), P(2)], room.Match!.VotingOrder);
        Assert.True(room.Match.BoardFor(P(3))!.Skipped);

        // Each board's time runs out in turn, then the reveal shows three boards and not four.
        for (var board = 1; board <= 3; board++) Assert.True(room.AdvanceIfDue(Random(), Now.AddSeconds(45 * board)));
        Assert.Equal(Phase.Reveal, room.Phase);
        var shown = new List<PlayerId> { room.Match.RevealSubject!.Value };
        while (room.Phase == Phase.Reveal)
        {
            Ok(room.NextReveal(P(0), Now));
            if (room.Phase == Phase.Reveal) shown.Add(room.Match.RevealSubject!.Value);
        }
        Assert.Equal([P(0), P(1), P(2)], shown);
        Assert.Equal(3, room.Match.RevealBoardCount);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R19")]
    public void A_player_who_is_there_but_chose_nothing_still_has_their_board_shown_at_the_reveal()
    {
        var room = Building(4);
        foreach (var subject in new[] { P(0), P(1), P(2) }) Ok(room.PlaceCard(subject, room.Match!.HandOf(subject)[0].Id, [Circle.Love], Now));
        foreach (var player in room.Players.ToList()) Ok(room.SubmitBoard(player.Id, Now));

        Assert.False(room.Match!.BoardFor(P(3))!.Skipped);
        Assert.Equal(4, room.Match.RevealBoardCount);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R23")]
    public void The_scoreboard_says_how_many_cards_each_player_wrote()
    {
        var room = Writing(3);
        // Ana writes all 12 of her cards, Ben writes 2 and Cy none.
        foreach (var slot in room.Match!.Slots.Where(s => s.Author == P(0))) Ok(room.SaveSlot(P(0), slot.Id, "A card", Now));
        foreach (var slot in room.Match.Slots.Where(s => s.Author == P(1)).Take(2)) Ok(room.SaveSlot(P(1), slot.Id, "A card", Now));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(6)));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(9)));
        while (room.Phase == Phase.Voting) Assert.True(room.AdvanceIfDue(Random(), Now.AddHours(1)));
        while (room.Phase == Phase.Reveal) Ok(room.NextReveal(P(0), Now));

        var lines = room.Match.Scoreboard!.Lines;
        Assert.Equal(12, lines.Single(l => l.Player == P(0)).CardsWritten);
        Assert.Equal(2, lines.Single(l => l.Player == P(1)).CardsWritten);
        Assert.Equal(0, lines.Single(l => l.Player == P(2)).CardsWritten);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R19")]
    public void A_skipped_board_is_still_skipped_after_the_room_is_written_down_and_read_back()
    {
        var room = Building(4);
        room.MarkConnection(P(3), false, Random(), Now);
        Ok(room.PlaceCard(P(0), room.Match!.HandOf(P(0))[0].Id, [Circle.Love], Now));
        Assert.True(room.AdvanceIfDue(Random(), Now.AddMinutes(3)));

        var back = Room.Restore(room.ToState());

        Assert.True(back.Match!.BoardFor(P(3))!.Skipped);
        Assert.False(back.Match.BoardFor(P(0))!.Skipped);
    }
}
