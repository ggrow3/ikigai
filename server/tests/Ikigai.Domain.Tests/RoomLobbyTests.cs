// Requirements: IKI-17-R1, IKI-17-R4, IKI-17-R5, IKI-17-R6, IKI-18-R3, IKI-18-R4, IKI-18-R5, IKI-18-R6, IKI-18-R7, IKI-14-R8, IKI-14-R9,
// IKI-16-R6, IKI-34-R4, IKI-34-R6, IKI-34-R7, IKI-34-R12, IKI-19-R1, IKI-19-R2, IKI-40-R1, IKI-40-R17
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

public class RoomLobbyTests
{
    [Fact]
    [Trait("Requirement", "IKI-17-R1")]
    public void A_room_code_is_five_characters_from_the_allowed_set()
    {
        var random = Random(3);
        var codes = Enumerable.Range(0, 1000).Select(_ => RoomCode.Generate(random).Value).ToList();
        Assert.All(codes, code => Assert.Matches("^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$", code));
        Assert.True(codes.Distinct().Count() > 990);
        Assert.True(RoomCode.TryCreate(" k7qxm ", out var typed));
        Assert.Equal("K7QXM", typed.Value);
        Assert.False(RoomCode.TryCreate("K7QX0", out _));
        Assert.False(RoomCode.TryCreate("K7QX", out _));
    }

    [Fact]
    [Trait("Requirement", "IKI-17-R1")]
    public void Creating_a_room_seats_the_creator_as_host()
    {
        var room = Room.Create(Code(), P(0), Name("Ana"), Now);
        Assert.Equal(Phase.Lobby, room.Phase);
        Assert.Equal(P(0), room.HostId);
        Assert.Equal(1, room.Version);
        var host = Assert.Single(room.Players);
        Assert.Equal(("Ana", 0, true, false), (host.Name.Value, host.Seat, host.Connected, host.Spectator));
        Assert.Null(room.Match);
    }

    [Fact]
    [Trait("Requirement", "IKI-17-R4")]
    public void A_display_name_is_1_to_20_characters_after_cleaning()
    {
        Assert.True(DisplayName.TryCreate("  Sam ", out var sam));
        Assert.Equal("Sam", sam.Value);
        Assert.True(DisplayName.TryCreate(new string('x', 20), out _));
        Assert.False(DisplayName.TryCreate(new string('x', 21), out _));
        Assert.False(DisplayName.TryCreate("   ", out _));
        Assert.True(DisplayName.TryCreate("Sa\u0000m", out var cleaned));
        Assert.Equal("Sam", cleaned.Value);
    }

    [Fact]
    [Trait("Requirement", "IKI-17-R5")]
    public void Seating_a_player_gives_the_next_seat_one_event_and_one_version()
    {
        var room = Lobby(1);
        Ok(room.Seat(P(1), Name("Ben"), Now));
        Assert.Equal(2, room.Version);
        Assert.Equal([0, 1], room.Players.Select(p => p.Seat));
        var seated = Assert.IsType<PlayerSeated>(Assert.Single(room.TakeEvents()));
        Assert.Equal(P(1), seated.Player);
        Assert.Empty(room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-17-R6")]
    public void A_name_taken_in_any_letter_case_is_refused_and_nothing_changes()
    {
        var room = Lobby(2);
        Refused(ErrorCode.NameTaken, room.Seat(P(5), Name("bEN"), Now));
        Assert.Equal(2, room.Players.Count);
        Assert.Equal(2, room.Version);
        Assert.Empty(room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-17-R6")]
    public void A_seventeenth_player_is_refused()
    {
        var room = Lobby(16);
        Refused(ErrorCode.RoomFull, room.Seat(P(16), Name("Quin"), Now));
        Assert.Equal(16, room.Players.Count);
    }

    [Fact]
    public void Seating_a_player_who_is_already_seated_changes_nothing()
    {
        var room = Lobby(2);
        Ok(room.Seat(P(1), Name("Ben again"), Now));
        Assert.Equal(2, room.Players.Count);
        Assert.Equal("Ben", room.Players[1].Name.Value);
        Assert.Empty(room.TakeEvents());
    }

    [Fact]
    [Trait("Requirement", "IKI-40-R17")]
    public void A_player_who_joins_after_the_match_started_is_a_spectator_until_play_again()
    {
        var room = Writing(4);
        Ok(room.Seat(P(9), Name("Late"), Now));
        Assert.True(room.Players.Single(p => p.Id == P(9)).Spectator);
        Assert.DoesNotContain(room.Match!.Slots, s => s.Author == P(9) || s.Subject == P(9));
        Refused(ErrorCode.WrongPhase, room.SetReady(P(9), true, Random(), Now));

        var scores = Scores(4);
        Ok(scores.Seat(P(9), Name("Late"), Now));
        Ok(scores.PlayAgain(P(0), Now));
        Assert.False(scores.Players.Single(p => p.Id == P(9)).Spectator);
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R3")]
    public void The_host_changes_settings_within_their_limits()
    {
        var room = Lobby();
        var settings = MatchSettings.Default with { WritingSeconds = 480, ShowAuthors = false };
        Ok(room.ChangeSettings(P(0), settings, Now));
        Assert.Equal(settings, room.Settings);
        Assert.IsType<SettingsChanged>(Assert.Single(room.TakeEvents()));
    }

    [Theory]
    [Trait("Requirement", "IKI-14-R8")]
    [InlineData(179, 180, 45, 50)]
    [InlineData(601, 180, 45, 50)]
    [InlineData(360, 119, 45, 50)]
    [InlineData(360, 301, 45, 50)]
    [InlineData(360, 180, 19, 50)]
    [InlineData(360, 180, 91, 50)]
    [InlineData(360, 180, 45, 24)]
    [InlineData(360, 180, 45, 101)]
    public void A_setting_outside_its_limits_is_refused_and_the_settings_stay(int writing, int building, int voting, int percent)
    {
        var room = Lobby();
        Assert.NotNull(room.ChangeSettings(P(0), new MatchSettings(writing, building, voting, percent, true), Now));
        Assert.Equal(MatchSettings.Default, room.Settings);
        Assert.Equal((360, 180, 45, 50, true),
            (MatchSettings.Default.WritingSeconds, MatchSettings.Default.BuildingSeconds, MatchSettings.Default.VotingSeconds, MatchSettings.Default.ChoicePercent, MatchSettings.Default.ShowAuthors));
    }

    [Fact]
    [Trait("Requirement", "IKI-16-R4")]
    public void Only_the_host_changes_settings_removes_players_and_starts_and_only_in_the_lobby()
    {
        var room = Lobby();
        Refused(ErrorCode.NotHost, room.ChangeSettings(P(1), MatchSettings.Default, Now));
        Refused(ErrorCode.NotHost, room.RemovePlayer(P(1), P(2), Now));
        Refused(ErrorCode.NotHost, room.StartMatch(P(1), Now));
        Assert.Equal(Phase.Lobby, room.Phase);
        Assert.Empty(room.TakeEvents());

        var writing = Writing();
        Refused(ErrorCode.WrongPhase, writing.ChangeSettings(P(0), MatchSettings.Default, Now));
        Refused(ErrorCode.WrongPhase, writing.RemovePlayer(P(0), P(2), Now));
        Refused(ErrorCode.WrongPhase, writing.StartMatch(P(0), Now));
        // Who is asking is checked before when (IKI-16 notes).
        Refused(ErrorCode.NotHost, writing.StartMatch(P(1), Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R6")]
    public void The_host_removes_a_player()
    {
        var room = Lobby();
        Ok(room.RemovePlayer(P(0), P(2), Now));
        Assert.Equal([P(0), P(1), P(3)], room.Players.Select(p => p.Id));
        Assert.Equal(P(2), Assert.IsType<PlayerUnseated>(Assert.Single(room.TakeEvents())).Player);
        // A removed player may come back with the code, and takes a new seat.
        Ok(room.Seat(P(2), Name("Cy"), Now));
        Assert.Equal(4, room.Players.Single(p => p.Id == P(2)).Seat);
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R7")]
    public void When_the_host_leaves_the_longest_seated_connected_player_becomes_host()
    {
        var room = Lobby();
        room.MarkConnection(P(1), false, Random(), Now);
        room.TakeEvents();
        Ok(room.Leave(P(0), Now));
        Assert.Equal(P(2), room.HostId);
        Assert.Equal([typeof(PlayerUnseated), typeof(HostChanged)], room.TakeEvents().Select(e => e.GetType()));
        Assert.DoesNotContain(room.Players, p => p.Id == P(0));
    }

    [Fact]
    public void A_room_closes_when_its_last_player_leaves()
    {
        var room = Lobby(1);
        Ok(room.Leave(P(0), Now));
        Assert.True(room.IsClosed);
        Assert.Contains(room.TakeEvents(), e => e is RoomClosed);
        Refused(ErrorCode.RoomNotFound, room.Seat(P(1), Name("Ben"), Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R4")]
    public void A_match_needs_enough_connected_players()
    {
        Refused(ErrorCode.TooFewPlayers, Lobby(1).StartMatch(P(0), Now));
        var room = Lobby(3);
        room.MarkConnection(P(2), false, Random(), Now);
        room.MarkConnection(P(1), false, Random(), Now);
        // Only the connected players count: one of three is too few.
        Refused(ErrorCode.TooFewPlayers, room.StartMatch(P(0), Now));
        Assert.Equal(Phase.Lobby, room.Phase);
        // Two connected players are enough: they play the Duo variant (IKI-40-R1). Changed with slice 8, with the owner's agreement.
        room.MarkConnection(P(1), true, Random(), Now);
        Ok(room.StartMatch(P(0), Now));
        Assert.Equal(Variant.Duo, room.Match!.Variant);
    }

    [Fact]
    [Trait("Requirement", "IKI-18-R5")]
    public void Starting_a_match_locks_the_players_assigns_slots_and_moves_to_writing()
    {
        var room = Lobby(4);
        Ok(room.StartMatch(P(0), Now));
        Assert.Equal(Phase.Writing, room.Phase);
        Assert.Equal(Now.AddMinutes(6), room.Deadline);
        Assert.Equal(Variant.Standard, room.Match!.Variant);
        Assert.Equal([typeof(MatchStarted), typeof(PhaseAdvanced)], room.TakeEvents().Select(e => e.GetType()));
        Assert.Equal(48, room.Match.Slots.Count);
        foreach (var player in room.Players)
        {
            Assert.Equal(12, room.Match.Slots.Count(s => s.Author == player.Id));
            Assert.Equal(12, room.Match.Slots.Count(s => s.Subject == player.Id));
            Assert.DoesNotContain(room.Match.Slots, s => s.Author == player.Id && s.Subject == player.Id);
        }
    }

    [Theory]
    [Trait("Requirement", "IKI-19-R1")]
    [InlineData(3, 6, 12)]
    [InlineData(4, 4, 12)]
    [InlineData(5, 3, 12)]
    [InlineData(6, 3, 15)]
    [InlineData(7, 2, 12)]
    [InlineData(8, 2, 14)]
    public void Each_author_has_the_slots_of_the_allocation_table(int players, int perSubject, int cardsEach)
    {
        var seats = Enumerable.Range(0, players).Select(seat => (P(seat), seat)).ToList();
        var slots = SlotAllocator.Allocate(seats, Variant.Standard);
        Assert.Equal(players * cardsEach, slots.Count);
        Assert.Equal(slots.Count, slots.Select(s => s.Id).Distinct().Count());
        foreach (var (author, _) in seats)
            foreach (var (subject, _) in seats.Where(s => s.Item1 != author))
                Assert.Equal(perSubject, slots.Count(s => s.Author == author && s.Subject == subject));
        Assert.Equal(slots.Select(s => (s.Id, s.Author, s.Subject, s.Circle)), SlotAllocator.Allocate(seats, Variant.Standard).Select(s => (s.Id, s.Author, s.Subject, s.Circle)));
    }

    [Fact]
    [Trait("Requirement", "IKI-19-R2")]
    public void With_four_players_each_subject_is_offered_three_slots_of_each_circle()
    {
        var seats = Enumerable.Range(0, 4).Select(seat => (P(seat), seat)).ToList();
        var slots = SlotAllocator.Allocate(seats, Variant.Standard);
        foreach (var (subject, _) in seats)
            foreach (var circle in Enum.GetValues<Circle>())
                Assert.Equal(3, slots.Count(s => s.Subject == subject && s.Circle == circle));
        // Circle number (author seat + subject seat + slot index) modulo 4.
        var first = slots.First(s => s.Author == P(1) && s.Subject == P(2));
        Assert.Equal(Circle.Paid, first.Circle);
    }

    [Theory]
    [Trait("Requirement", "IKI-40-R1")]
    [InlineData(2, Variant.Duo)]
    [InlineData(3, Variant.Standard)]
    [InlineData(8, Variant.Standard)]
    [InlineData(9, Variant.LargeGroup)]
    [InlineData(16, Variant.LargeGroup)]
    public void The_variant_follows_the_player_count(int players, Variant expected) => Assert.Equal(expected, SlotAllocator.VariantFor(players));

    [Fact]
    public void No_variant_exists_for_one_player_or_for_more_than_sixteen()
    {
        Assert.Null(SlotAllocator.VariantFor(1));
        Assert.Null(SlotAllocator.VariantFor(17));
    }

    [Fact]
    [Trait("Requirement", "IKI-16-R6")]
    public void The_version_rises_by_one_for_each_accepted_command_and_not_for_a_refused_one()
    {
        var room = Lobby(3);
        var before = room.Version;
        Refused(ErrorCode.NotHost, room.StartMatch(P(1), Now));
        Assert.Equal(before, room.Version);
        Ok(room.ChangeSettings(P(0), MatchSettings.Default with { VotingSeconds = 30 }, Now));
        Ok(room.StartMatch(P(0), Now));
        Assert.Equal(before + 2, room.Version);
    }

    [Fact]
    [Trait("Requirement", "IKI-14-R9")]
    public void Play_again_returns_the_same_players_to_the_lobby_with_no_match()
    {
        var room = Scores();
        Refused(ErrorCode.NotHost, room.PlayAgain(P(1), Now));
        Ok(room.PlayAgain(P(0), Now));
        Assert.Equal(Phase.Lobby, room.Phase);
        Assert.Null(room.Match);
        Assert.Null(room.Deadline);
        Assert.Equal(4, room.Players.Count);
        Refused(ErrorCode.WrongPhase, Lobby().PlayAgain(P(0), Now));
    }
}
