// Requirements: IKI-24-R1, IKI-24-R4, IKI-24-R5, IKI-24-R7, IKI-24-R8, IKI-24-R9, IKI-18-R7, IKI-40-R22
using Ikigai.Domain.Matches;

namespace Ikigai.Domain.Tests;

/// <summary>What a room does about players whose connection has gone, as time passes.</summary>
public class RoomAbsenceTests
{
    private static DateTimeOffset After(int seconds) => A.Now.AddSeconds(seconds);

    private static void Drop(Room room, int seat, int atSeconds = 0) => Assert.True(room.MarkConnection(A.P(seat), false, A.Random(), After(atSeconds)));

    [Fact]
    [Trait("Requirement", "IKI-24-R4")]
    public void A_dropped_player_keeps_their_seat_and_the_time_they_went_is_kept()
    {
        var room = A.Lobby();
        Drop(room, 2, atSeconds: 5);

        var player = room.Player(A.P(2))!;
        Assert.False(player.Connected);
        Assert.Equal(After(5), player.DisconnectedAt);
        Assert.Contains(new PlayerConnectionChanged(A.P(2)), room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R5")]
    public void A_player_who_comes_back_is_connected_again()
    {
        var room = A.Lobby();
        Drop(room, 2);

        Assert.True(room.MarkConnection(A.P(2), true, A.Random(), After(30)));

        Assert.True(room.Player(A.P(2))!.Connected);
        Assert.Null(room.Player(A.P(2))!.DisconnectedAt);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R7")]
    public void In_the_lobby_a_player_gone_for_60_seconds_still_has_their_seat()
    {
        var room = A.Lobby();
        Drop(room, 2);

        Assert.False(room.AdvanceIfDue(A.Random(), After(60)));

        Assert.NotNull(room.Player(A.P(2)));
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R7")]
    public void In_the_lobby_a_player_gone_for_more_than_60_seconds_is_unseated()
    {
        var room = A.Lobby();
        Drop(room, 2);
        room.TakeEvents();
        var version = room.Version;

        Assert.True(room.AdvanceIfDue(A.Random(), After(61)));

        Assert.Null(room.Player(A.P(2)));
        Assert.Equal(3, room.Players.Count);
        Assert.Equal(version + 1, room.Version);
        Assert.Contains(new PlayerUnseated(A.P(2)), room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R7")]
    public void In_the_lobby_a_player_who_came_back_in_time_is_not_unseated()
    {
        var room = A.Lobby();
        Drop(room, 2);
        room.MarkConnection(A.P(2), true, A.Random(), After(40));

        Assert.False(room.AdvanceIfDue(A.Random(), After(300)));

        Assert.NotNull(room.Player(A.P(2)));
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R7")]
    public void In_the_lobby_a_host_gone_too_long_is_unseated_and_the_longest_seated_player_becomes_host()
    {
        var room = A.Lobby();
        Drop(room, 0);
        room.TakeEvents();

        Assert.True(room.AdvanceIfDue(A.Random(), After(61)));

        Assert.Null(room.Player(A.P(0)));
        Assert.Equal(A.P(1), room.HostId);
        Assert.Contains(new HostChanged(A.P(1)), room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R7")]
    public void A_lobby_that_everyone_has_left_for_too_long_closes()
    {
        var room = A.Lobby(2);
        Drop(room, 0);
        Drop(room, 1);

        Assert.True(room.AdvanceIfDue(A.Random(), After(61)));

        Assert.True(room.IsClosed);
        Assert.Contains(room.TakeEvents(), e => e is RoomClosed);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R8")]
    public void During_a_match_a_dropped_player_keeps_their_seat_however_long_they_are_gone()
    {
        var room = A.Writing();
        Drop(room, 3);

        room.AdvanceIfDue(A.Random(), After(300));

        Assert.NotNull(room.Player(A.P(3)));
        Assert.False(room.Player(A.P(3))!.Connected);
        Assert.Equal(Phase.Writing, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R7")]
    public void During_a_match_a_host_gone_beyond_the_grace_period_hands_the_role_on_and_keeps_their_seat()
    {
        var room = A.Writing();
        Drop(room, 0);
        room.TakeEvents();

        Assert.False(room.AdvanceIfDue(A.Random(), After(60)));
        Assert.Equal(A.P(0), room.HostId);

        Assert.True(room.AdvanceIfDue(A.Random(), After(61)));

        Assert.Equal(A.P(1), room.HostId);
        Assert.NotNull(room.Player(A.P(0)));
        Assert.Contains(new HostChanged(A.P(1)), room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R7")]
    public void A_host_who_comes_back_within_the_grace_period_stays_host()
    {
        var room = A.Writing();
        Drop(room, 0);
        room.MarkConnection(A.P(0), true, A.Random(), After(45));

        Assert.False(room.AdvanceIfDue(A.Random(), After(120)));

        Assert.Equal(A.P(0), room.HostId);
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R7")]
    public void The_host_role_does_not_move_when_nobody_else_is_connected()
    {
        var room = A.Writing(3);
        Drop(room, 0);
        Drop(room, 1);
        Drop(room, 2);

        room.AdvanceIfDue(A.Random(), After(61));

        Assert.Equal(A.P(0), room.HostId);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R9")]
    public void A_match_with_one_player_connected_goes_on_for_2_minutes()
    {
        var room = A.Writing(3);
        Drop(room, 1);
        Drop(room, 2);

        room.AdvanceIfDue(A.Random(), After(120));

        Assert.Equal(Phase.Writing, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R9")]
    [Trait("Requirement", "IKI-40-R22")]
    public void A_match_with_one_player_connected_for_more_than_2_minutes_ends_with_scores()
    {
        var room = A.Writing(3);
        Drop(room, 1);
        Drop(room, 2);
        room.TakeEvents();

        Assert.True(room.AdvanceIfDue(A.Random(), After(121)));

        Assert.Equal(Phase.Scores, room.Phase);
        Assert.Null(room.Deadline);
        Assert.NotNull(room.Match!.Scoreboard);
        var events = room.TakeEvents();
        Assert.Contains(new PhaseAdvanced(Phase.Scores), events);
        Assert.Contains(events, e => e is MatchScored);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R9")]
    public void The_2_minutes_are_counted_from_when_the_second_last_player_went()
    {
        var room = A.Writing(3);
        Drop(room, 1, atSeconds: 0);
        Drop(room, 2, atSeconds: 100);

        room.AdvanceIfDue(A.Random(), After(200));
        Assert.Equal(Phase.Writing, room.Phase);

        room.AdvanceIfDue(A.Random(), After(221));
        Assert.Equal(Phase.Scores, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R9")]
    public void A_match_goes_on_when_a_second_player_comes_back_within_2_minutes()
    {
        var room = A.Writing(3);
        Drop(room, 1);
        Drop(room, 2);
        room.MarkConnection(A.P(2), true, A.Random(), After(90));

        room.AdvanceIfDue(A.Random(), After(200));

        Assert.Equal(Phase.Writing, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R22")]
    public void A_match_ended_early_scores_what_has_been_played()
    {
        var room = A.Building(3);
        var card = room.Match!.HandOf(A.P(0))[0];
        A.Ok(room.PlaceCard(A.P(0), card.Id, [card.SuggestedCircle], A.Now));
        Drop(room, 1);
        Drop(room, 2);

        room.AdvanceIfDue(A.Random(), After(121));

        Assert.Equal(Phase.Scores, room.Phase);
        var line = room.Match.Scoreboard!.Lines.Single(l => l.Player == card.Author);
        Assert.True(line.FromChoices > 0);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R9")]
    public void A_match_that_has_reached_its_scores_is_not_ended_again()
    {
        var room = A.Scores(3);
        Drop(room, 1);
        Drop(room, 2);

        Assert.False(room.AdvanceIfDue(A.Random(), After(500)));

        Assert.Equal(Phase.Scores, room.Phase);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R1")]
    public void A_room_says_when_it_next_needs_looking_at()
    {
        Assert.Null(A.Lobby().NextDue);

        var writing = A.Writing();
        Assert.Equal(writing.Deadline, writing.NextDue);

        var lobby = A.Lobby();
        Drop(lobby, 2, atSeconds: 10);
        Assert.Equal(After(10) + Room.LobbyGrace, lobby.NextDue);

        var short_ = A.Writing(3);
        Drop(short_, 1, atSeconds: 0);
        Drop(short_, 2, atSeconds: 20);
        Assert.Equal(After(20) + Room.AloneGrace, short_.NextDue);

        var hostGone = A.Writing();
        Drop(hostGone, 0, atSeconds: 30);
        Assert.Equal(After(30) + Room.HostGrace, hostGone.NextDue);
    }

    [Fact]
    [Trait("Requirement", "IKI-24-R1")]
    public void A_closed_room_needs_no_looking_at()
    {
        var room = A.Lobby(2);
        Drop(room, 0);
        Drop(room, 1);
        room.AdvanceIfDue(A.Random(), After(61));

        Assert.Null(room.NextDue);
    }
}
