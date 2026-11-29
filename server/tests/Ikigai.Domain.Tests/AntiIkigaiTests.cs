// Requirements: IKI-60-R1, IKI-60-R3, IKI-60-R5, IKI-60-R7, IKI-60-R8, IKI-60-R10, IKI-60-R14, IKI-34-R8
using System.Text.Json;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

public class AntiIkigaiTests
{
    private static readonly MatchSettings On = MatchSettings.Default with { AntiIkigai = true };
    private static readonly Circle[] All = [Circle.Love, Circle.Good, Circle.Needs, Circle.Paid];

    [Fact]
    [Trait("Requirement", "IKI-60-R1")]
    public void Anti_ikigai_starts_off_and_the_host_can_turn_it_on()
    {
        var room = Lobby();
        Assert.False(MatchSettings.Default.AntiIkigai);
        Assert.False(room.Settings.AntiIkigai);
        Ok(room.ChangeSettings(P(0), On, Now));
        Assert.True(room.Settings.AntiIkigai);
        Refused(ErrorCode.NotHost, room.ChangeSettings(P(1), MatchSettings.Default, Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R14")]
    public void With_anti_ikigai_off_a_match_has_no_anti_slot_and_no_anti_card()
    {
        var room = Building(4);
        Assert.DoesNotContain(room.Match!.Slots, slot => slot.Anti);
        Assert.DoesNotContain(room.Match.Cards, card => card.Anti);
    }

    [Theory]
    [Trait("Requirement", "IKI-60-R3")]
    [InlineData(2, 8, 4)]
    [InlineData(3, 6, 3)]
    [InlineData(4, 4, 2)]
    [InlineData(5, 3, 1)]
    [InlineData(6, 3, 1)]
    [InlineData(7, 2, 1)]
    [InlineData(8, 2, 1)]
    [InlineData(12, 3, 1)]
    public void The_last_half_rounded_down_of_an_authors_slots_about_a_subject_are_anti_slots(int players, int slots, int anti)
    {
        var room = Writing(players, On);
        var pairs = room.Match!.Slots.GroupBy(slot => (slot.Author, slot.Subject)).ToList();
        Assert.NotEmpty(pairs);
        foreach (var pair in pairs)
        {
            var marks = pair.Select(slot => slot.Anti).ToList();
            Assert.Equal(slots, marks.Count);
            // The slots of a pair are made in order: the anti ones are the last.
            Assert.Equal(Enumerable.Repeat(false, slots - anti).Concat(Enumerable.Repeat(true, anti)), marks);
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R3")]
    public void In_duo_the_four_anti_slots_are_one_for_each_circle_and_so_are_the_other_four()
    {
        var room = Writing(2, On);
        foreach (var pair in room.Match!.Slots.GroupBy(slot => slot.Author))
        {
            Assert.Equal(All, pair.Where(slot => slot.Anti).Select(slot => slot.Circle).Order());
            Assert.Equal(All, pair.Where(slot => !slot.Anti).Select(slot => slot.Circle).Order());
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R5")]
    public void An_anti_slot_with_text_becomes_an_anti_card_and_an_empty_one_becomes_nothing()
    {
        var room = Writing(2, On);
        var slots = room.Match!.Slots.Where(slot => slot.Author == P(0)).ToList();
        // Ana writes three of her four anti slots and one other slot.
        foreach (var slot in slots.Where(slot => slot.Anti).Take(3)) Ok(room.SaveSlot(P(0), slot.Id, $"Anti {slot.Circle}", Now));
        Ok(room.SaveSlot(P(0), slots.First(slot => !slot.Anti).Id, "Plain", Now));
        foreach (var player in room.Players.ToList()) Ok(room.SetReady(player.Id, true, Random(), Now));
        var hand = room.Match.HandOf(P(1));
        Assert.Equal(4, hand.Count);
        Assert.Equal(3, hand.Count(card => card.Anti));
        Assert.All(hand.Where(card => card.Anti), card => Assert.StartsWith("Anti ", card.Text.Value));
        Assert.Equal("Plain", hand.Single(card => !card.Anti).Text.Value);
        // The circle of an anti card is the circle of its slot.
        Assert.All(hand.Where(card => card.Anti), card => Assert.Equal($"Anti {card.SuggestedCircle}", card.Text.Value));
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R8")]
    public void Anti_cards_count_in_the_hand_and_in_the_choice_limit_as_any_card_does()
    {
        var room = Building(2, On);
        var hand = room.Match!.HandOf(P(0));
        Assert.Equal(8, hand.Count);
        Assert.Equal(4, hand.Count(card => card.Anti));
        Assert.Equal(4, room.Match.BoardFor(P(0))!.ChoiceLimit);
        // Three anti cards and one other use the four choices; a fifth card of either kind is refused.
        foreach (var card in hand.Where(card => card.Anti).Take(3)) Ok(room.PlaceCard(P(0), card.Id, [card.SuggestedCircle], Now));
        Ok(room.PlaceCard(P(0), hand.First(card => !card.Anti).Id, [Circle.Love], Now));
        Refused(ErrorCode.ChoiceLimitReached, room.PlaceCard(P(0), hand.Last(card => card.Anti).Id, [Circle.Love], Now));
        Refused(ErrorCode.ChoiceLimitReached, room.PlaceCard(P(0), hand.Last(card => !card.Anti).Id, [Circle.Love], Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R7")]
    public void An_anti_card_keeps_its_mark_and_its_circles_when_it_is_placed()
    {
        var room = Building(2, On);
        var anti = room.Match!.HandOf(P(0)).First(card => card.Anti);
        Ok(room.PlaceCard(P(0), anti.Id, [Circle.Love, Circle.Good], Now));
        var placed = room.Match.BoardOf(P(0)).Single();
        Assert.True(placed.Anti);
        Assert.Equal("love+good", placed.Circles!.Key);
    }

    [Fact]
    [Trait("Requirement", "IKI-60-R10")]
    public void An_anti_card_scores_for_its_circles_and_its_votes_as_any_card_does()
    {
        var room = Building(3, On);
        // Ana chooses one anti card, in all four circles, and one other card, in one circle.
        var hand = room.Match!.HandOf(P(0));
        var anti = hand.First(card => card.Anti);
        var plain = hand.First(card => !card.Anti && card.Author != anti.Author);
        Ok(room.PlaceCard(P(0), anti.Id, All, Now));
        Ok(room.PlaceCard(P(0), plain.Id, [Circle.Love], Now));
        foreach (var player in room.Players.ToList()) Ok(room.SubmitBoard(player.Id, Now));
        Assert.Equal(Phase.Voting, room.Phase);
        // The author of the other card votes the anti card funniest.
        Ok(room.CastVote(plain.Author, P(0), VoteCategory.Funniest, anti.Id, Now));
        var later = Now;
        while (room.Phase == Phase.Voting)
        {
            later += TimeSpan.FromMinutes(2);
            room.AdvanceIfDue(Random(), later);
        }
        while (room.Phase == Phase.Reveal) Ok(room.NextReveal(P(0), later));
        var lines = room.Match.Scoreboard!.Lines;
        var rules = room.Rules;
        Assert.Equal(4 * rules.PointsPerCircle + rules.PointsPerVote, lines.Single(line => line.Player == anti.Author).Total);
        Assert.Equal(rules.PointsPerCircle, lines.Single(line => line.Player == plain.Author).Total);
    }

    [Fact]
    [Trait("Requirement", "IKI-34-R8")]
    public void A_match_written_down_and_read_back_keeps_its_anti_slots_and_anti_cards()
    {
        var room = Building(2, On);
        var json = JsonSerializer.Serialize(room.ToState());
        var back = Room.Restore(JsonSerializer.Deserialize<RoomState>(json)!);
        Assert.True(back.Settings.AntiIkigai);
        Assert.Equal(room.Match!.Slots.Select(slot => (slot.Id, slot.Anti)), back.Match!.Slots.Select(slot => (slot.Id, slot.Anti)));
        Assert.Equal(room.Match.Cards.Select(card => (card.Id, card.Anti)), back.Match.Cards.Select(card => (card.Id, card.Anti)));
        Assert.Equal(8, back.Match.Cards.Count(card => card.Anti));
        Assert.Equal(json, JsonSerializer.Serialize(back.ToState()));

        // A match written down before anti cards existed reads back with none.
        var old = JsonSerializer.Serialize(Building(3).ToState()).Replace(",\"Anti\":false", "").Replace(",\"AntiIkigai\":false", "");
        var restored = Room.Restore(JsonSerializer.Deserialize<RoomState>(old)!);
        Assert.False(restored.Settings.AntiIkigai);
        Assert.DoesNotContain(restored.Match!.Cards, card => card.Anti);
    }
}
