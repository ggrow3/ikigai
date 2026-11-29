// Requirements: IKI-60-R1, IKI-60-R4, IKI-60-R5, IKI-60-R9, IKI-60-R11, IKI-60-R14, IKI-16-R5
using Ikigai.Application;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;

namespace Ikigai.Api.Tests;

/// <summary>What each player is sent of the anti-ikigai (IKI-60): the setting, and the mark on every anti slot and anti card.</summary>
public sealed class AntiIkigaiViewTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 29, 10, 0, 0, TimeSpan.Zero);
    private readonly FixedRandom _random = new();

    private static PlayerId P(int seat) => new($"p{seat}");

    /// <summary>A Duo match in Building, with everything written, with Anti-ikigai on or off.</summary>
    private Room Building(bool anti)
    {
        Assert.True(RoomCode.TryCreate("K7QXM", out var code));
        static DisplayName Name(string raw) => DisplayName.TryCreate(raw, out var name) ? name : throw new InvalidOperationException();
        var room = Room.Create(code, P(0), Name("Ana"), Now);
        Assert.Null(room.Seat(P(1), Name("Steve"), Now));
        Assert.Null(room.ChangeSettings(P(0), MatchSettings.Default with { AntiIkigai = anti }, Now));
        Assert.Null(room.StartMatch(P(0), Now));
        foreach (var slot in room.Match!.Slots.ToList()) Assert.Null(room.SaveSlot(slot.Author, slot.Id, $"{(slot.Anti ? "Anti" : "Plain")} {slot.Id}", Now));
        return room;
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R1")]
    public void The_setting_is_sent_and_read_and_starts_off()
    {
        Assert.False(ViewBuilder.Settings(MatchSettings.Default).AntiIkigai);
        Assert.True(ViewBuilder.Settings(MatchSettings.Default with { AntiIkigai = true }).AntiIkigai);
        Assert.True(ViewBuilder.Settings(new SettingsDto(6, 3, 45, 50, true, false, true)).AntiIkigai);
        // A client that says nothing of it leaves it off.
        Assert.False(ViewBuilder.Settings(new SettingsDto(6, 3, 45, 50, true)).AntiIkigai);
        Assert.True(ViewBuilder.SnapshotFor(Building(true), P(0), Now).Settings.AntiIkigai);
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R4")]
    public void An_author_is_sent_which_of_their_slots_are_anti_slots()
    {
        var slots = ViewBuilder.SnapshotFor(Building(true), P(0), Now).MySlots;
        Assert.Equal(8, slots.Length);
        Assert.Equal([false, false, false, false, true, true, true, true], slots.Select(slot => slot.Anti));
        Assert.DoesNotContain(ViewBuilder.SnapshotFor(Building(false), P(0), Now).MySlots, slot => slot.Anti);
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R5")]
    public void Every_message_that_carries_an_anti_card_carries_its_mark()
    {
        var room = Building(true);
        foreach (var player in room.Players.ToList()) Assert.Null(room.SetReady(player.Id, true, _random, Now));
        Assert.Equal(Phase.Building, room.Phase);

        // The hand, in the event and in the snapshot.
        var dealt = ViewBuilder.Translate(room, room.TakeEvents()).Where(m => m.Name == "HandDealt" && m.To == P(1)).Select(m => (HandDealtEvent)m.Payload).Single();
        Assert.Equal(4, dealt.Cards.Count(card => card.Anti));
        Assert.All(dealt.Cards, card => Assert.Equal(card.Anti, card.Text.StartsWith("Anti ", StringComparison.Ordinal)));
        Assert.Equal(4, ViewBuilder.SnapshotFor(room, P(1), Now).MyHand.Count(card => card.Anti));

        // The board to vote on, and the board revealed (IKI-60-R9, IKI-60-R11).
        foreach (var subject in new[] { P(0), P(1) })
        {
            var hand = room.Match!.HandOf(subject);
            Assert.Null(room.PlaceCard(subject, hand.First(card => card.Anti).Id, [Circle.Love, Circle.Good], Now));
            Assert.Null(room.PlaceCard(subject, hand.First(card => !card.Anti).Id, [Circle.Paid], Now));
            Assert.Null(room.SubmitBoard(subject, Now));
        }
        Assert.Equal(Phase.Voting, room.Phase);
        var voting = ViewBuilder.SnapshotFor(room, P(1), Now).Voting!;
        Assert.Equal(2, voting.Cards.Length);
        Assert.Single(voting.Cards, card => card.Anti);
        Assert.All(voting.Cards, card => Assert.Equal(card.Anti, card.Text.StartsWith("Anti ", StringComparison.Ordinal)));

        Assert.True(room.AdvanceIfDue(_random, Now.AddMinutes(10)));
        Assert.Equal(Phase.Reveal, room.Phase);
        var revealed = ViewBuilder.SnapshotFor(room, P(0), Now).Reveal!;
        var anti = Assert.Single(revealed.Cards, card => card.Anti);
        Assert.Equal(["love", "good"], anti.Circles);
        Assert.StartsWith("Anti ", anti.Text, StringComparison.Ordinal);
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R14")]
    public void With_anti_ikigai_off_no_message_marks_a_card_as_anti()
    {
        var room = Building(false);
        foreach (var player in room.Players.ToList()) Assert.Null(room.SetReady(player.Id, true, _random, Now));
        Assert.DoesNotContain(ViewBuilder.SnapshotFor(room, P(1), Now).MyHand, card => card.Anti);
        Assert.False(ViewBuilder.SnapshotFor(room, P(1), Now).Settings.AntiIkigai);
    }
}
