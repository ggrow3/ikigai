// Requirements: IKI-15-R9, IKI-32-R3, IKI-34-R8
using System.Text.Json;
using Ikigai.Domain.Matches;

namespace Ikigai.Domain.Tests;

/// <summary>A room can be written down whole and read back, so that it can be kept in a store between commands.</summary>
public class RoomStateTests
{
    private static string Json(Room room) => JsonSerializer.Serialize(room.ToState());

    public static TheoryData<string> Stages => ["Lobby", "Writing", "Building", "Voting", "Reveal", "Scores"];

    private static Room At(string stage) => stage switch
    {
        "Lobby" => A.Lobby(),
        "Writing" => A.Writing(),
        "Building" => A.Building(),
        "Voting" => A.Voting(),
        "Reveal" => A.Reveal(),
        _ => A.Scores(),
    };

    [Theory]
    [MemberData(nameof(Stages))]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_room_read_back_is_the_room_that_was_written_down(string stage)
    {
        var room = At(stage);

        var back = Room.Restore(room.ToState());

        Assert.Equal(Json(room), Json(back));
        Assert.Equal(room.Version, back.Version);
        Assert.Equal(room.Phase, back.Phase);
        Assert.Equal(room.Deadline, back.Deadline);
        Assert.Equal(room.HostId, back.HostId);
        Assert.Equal(room.NextDue, back.NextDue);
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_room_read_back_has_nothing_waiting_to_be_published()
    {
        var back = Room.Restore(A.Writing().ToState());

        Assert.Empty(back.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_room_read_back_keeps_who_went_and_when()
    {
        var room = A.Writing(3);
        room.MarkConnection(A.P(1), false, A.Random(), A.Now.AddSeconds(5));
        room.MarkConnection(A.P(2), false, A.Random(), A.Now.AddSeconds(9));

        var back = Room.Restore(room.ToState());

        Assert.Equal(A.Now.AddSeconds(5), back.Player(A.P(1))!.DisconnectedAt);
        Assert.Equal(room.NextDue, back.NextDue);
        back.AdvanceIfDue(A.Random(), A.Now.AddSeconds(9) + Room.AloneGrace + TimeSpan.FromSeconds(1));
        Assert.Equal(Phase.Scores, back.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_match_read_back_in_writing_keeps_each_authors_text()
    {
        var room = A.Writing();
        var slot = room.Match!.Slots[0];
        A.Ok(room.SaveSlot(slot.Author, slot.Id, "Fixing everyone's wifi", A.Now));

        var back = Room.Restore(room.ToState());

        Assert.Equal("Fixing everyone's wifi", back.Match!.Slots[0].Text);
        A.Refused(ErrorCode.NotYourSlot, back.SaveSlot(slot.Subject, slot.Id, "Not mine", A.Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_match_read_back_in_building_keeps_hands_in_order_and_choice_limits()
    {
        var room = A.Building();
        var back = Room.Restore(room.ToState());

        foreach (var player in room.Players)
        {
            Assert.Equal(room.Match!.HandOf(player.Id).Select(c => c.Id), back.Match!.HandOf(player.Id).Select(c => c.Id));
            Assert.Equal(room.Match.BoardFor(player.Id)!.ChoiceLimit, back.Match.BoardFor(player.Id)!.ChoiceLimit);
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_match_read_back_at_every_step_ends_with_the_same_scores()
    {
        static Room Reload(Room room) => Room.Restore(room.ToState());

        var plain = A.Scores();

        var room = Reload(A.Writing());
        foreach (var slot in room.Match!.Slots.ToList())
            A.Ok(room.SaveSlot(slot.Author, slot.Id, $"About {slot.Subject.Value} from {slot.Author.Value} {slot.Id}", A.Now));
        room = Reload(room);
        foreach (var player in room.Players.ToList()) A.Ok(room.SetReady(player.Id, true, A.Random(), A.Now));
        room = Reload(room);
        Assert.Equal(Phase.Building, room.Phase);
        foreach (var board in room.Match!.Boards.ToList())
        {
            foreach (var card in room.Match!.HandOf(board.Subject).Take(board.ChoiceLimit).ToList())
                A.Ok(room.PlaceCard(board.Subject, card.Id, [card.SuggestedCircle], A.Now));
            room = Reload(room);
            A.Ok(room.SubmitBoard(board.Subject, A.Now));
        }
        Assert.Equal(Phase.Voting, room.Phase);
        while (room.Phase == Phase.Voting)
        {
            room = Reload(room);
            var subject = room.Match!.VotingSubject!.Value;
            foreach (var voter in room.Players.Select(p => p.Id).ToList())
            {
                if (room.Phase != Phase.Voting || room.Match.VotingSubject != subject) break;
                var card = room.Match.BoardOf(subject).First(c => c.Author != voter);
                A.Ok(room.CastVote(voter, subject, VoteCategory.Funniest, card.Id, A.Now));
                A.Ok(room.CastVote(voter, subject, VoteCategory.Accurate, card.Id, A.Now));
            }
        }
        for (var board = 0; board < 4; board++)
        {
            room = Reload(room);
            A.Ok(room.NextReveal(A.P(0), A.Now));
        }
        room = Reload(room);

        Assert.Equal(Phase.Scores, room.Phase);
        Assert.Equal(plain.Match!.Scoreboard!.Lines, room.Match!.Scoreboard!.Lines);
        Assert.Equal(plain.Match.Scoreboard.Winners, room.Match.Scoreboard.Winners);
    }

    [Fact]
    [Trait("Requirement", "IKI-15-R9")]
    public void A_room_read_back_after_a_match_player_left_at_the_scores_still_shows_the_scores()
    {
        var room = A.Scores();
        A.Ok(room.Leave(A.P(3), A.Now));

        var back = Room.Restore(room.ToState());

        Assert.Null(back.Player(A.P(3)));
        Assert.Equal(4, back.Match!.Players.Count);
        Assert.Equal(room.Match!.Scoreboard!.Lines, back.Match.Scoreboard!.Lines);
    }
}
