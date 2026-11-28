// The domain services of the Match context: calculations that span entities and hold no state (IKI-34-R10).
using Ikigai.Domain.Identity;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Matches;

/// <summary>Decides the variant and the writing slots from who is playing (IKI-19, IKI-40).</summary>
public static class SlotAllocator
{
    public const int MinPlayers = 2;
    public const int MaxPlayers = 16;

    private static readonly Circle[] Order = [Circle.Love, Circle.Good, Circle.Needs, Circle.Paid];

    /// <summary>The variant for a number of players, or null when no match can be played with that many (IKI-40-R1).</summary>
    public static Variant? VariantFor(int playerCount) => playerCount switch
    {
        < MinPlayers or > MaxPlayers => null,
        2 => Variant.Duo,
        <= 8 => Variant.Standard,
        _ => Variant.LargeGroup,
    };

    /// <summary>How many cards each author writes about each subject they are given (IKI-19 allocation table, IKI-40).</summary>
    public static int SlotsPerSubject(int playerCount) => playerCount switch
    {
        2 => 8,
        3 => 6,
        4 => 4,
        5 or 6 => 3,
        7 or 8 => 2,
        _ => 3,
    };

    /// <summary>
    /// The writing slots of a match. Each slot's circle is circle number (author seat + subject seat + slot index)
    /// modulo 4, so that every subject is offered a near-even spread of circles (IKI-19-R2). Seats here are the
    /// players' places in seat order, counted from 0.
    /// </summary>
    /// <summary>How many cards of a hand may be chosen: the share, rounded up, or the whole of a hand of fewer than 4 (IKI-20-R4, IKI-40-R20).</summary>
    public static int ChoiceLimit(int hand, int choicePercent) => hand < SmallHand ? hand : (hand * choicePercent + 99) / 100;

    /// <summary>A hand below this many cards may be chosen whole (IKI-40-R20).</summary>
    public const int SmallHand = 4;

    public static List<WritingSlot> Allocate(IReadOnlyList<(PlayerId Player, int Seat)> players, Variant variant)
    {
        var ordered = players.OrderBy(p => p.Seat).Select(p => p.Player).ToList();
        var perSubject = SlotsPerSubject(ordered.Count);
        var slots = new List<WritingSlot>();
        for (var author = 0; author < ordered.Count; author++)
        {
            foreach (var subject in SubjectsOf(author, ordered.Count, variant))
                for (var index = 0; index < perSubject; index++)
                    slots.Add(new WritingSlot($"s{slots.Count + 1}", ordered[author], ordered[subject], Order[(author + subject + index) % 4]));
        }
        return slots;
    }

    /// <summary>Who an author writes about: everyone else, or in a large group the next 4 seats, wrapping round (IKI-40-R11).</summary>
    private static IEnumerable<int> SubjectsOf(int author, int count, Variant variant) =>
        variant == Variant.LargeGroup
            ? Enumerable.Range(1, 4).Select(step => (author + step) % count)
            : Enumerable.Range(0, count).Where(subject => subject != author);
}

/// <summary>Scores a match from its boards and votes (IKI-22). The same inputs always give the same result (IKI-22-R8).</summary>
public static class ScoreCalculator
{
    public const int PointsPerCircle = 1;
    public const int PointsPerVote = 2;

    public static Scoreboard Calculate(IReadOnlyList<MatchCard> cards, IReadOnlyList<Vote> votes, IReadOnlyList<PlayerId> players)
    {
        // A card that was not chosen, or that the host removed, earns nothing and its votes count for nothing (IKI-22-R3).
        var scoring = cards.Where(c => c.IsChosen).ToList();
        int VotesFor(MatchCard card, VoteCategory category) => votes.Count(v => v.Card == card.Id && v.Category == category);

        var totals = players.Select(player =>
        {
            var written = scoring.Where(c => c.Author == player).ToList();
            var fromChoices = written.Sum(c => c.Circles!.Count * PointsPerCircle);
            var fromFunniest = written.Sum(c => VotesFor(c, VoteCategory.Funniest) * PointsPerVote);
            var fromAccurate = written.Sum(c => VotesFor(c, VoteCategory.Accurate) * PointsPerVote);
            return (Player: player, fromChoices, fromFunniest, fromAccurate, Total: fromChoices + fromFunniest + fromAccurate);
        }).ToList();

        // Highest total first; equal totals share a rank, and the next rank skips the places they took (IKI-22-R5).
        var lines = totals
            .OrderByDescending(t => t.Total)
            .Select(t => new ScoreLine(t.Player, t.fromChoices, t.fromFunniest, t.fromAccurate, t.Total, 1 + totals.Count(other => other.Total > t.Total),
                cards.Count(c => c.Author == t.Player)))
            .ToList();

        List<string> Award(VoteCategory category)
        {
            var most = scoring.Select(c => VotesFor(c, category)).DefaultIfEmpty(0).Max();
            return most == 0 ? [] : scoring.Where(c => VotesFor(c, category) == most).Select(c => c.Id).ToList();
        }

        return new Scoreboard(lines, Award(VoteCategory.Funniest), Award(VoteCategory.Accurate));
    }
}
