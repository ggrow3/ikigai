// The domain services of the Match context: calculations that span entities and hold no state (IKI-34-R10).
using Ikigai.Domain.Identity;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Matches;

/// <summary>
/// Decides the variant and the writing slots from who is playing (IKI-19, IKI-40). The numbers come from the rule
/// set it is given; with none given, from the standard one (IKI-50-R2).
/// </summary>
public static class SlotAllocator
{
    private static readonly Circle[] Order = [Circle.Love, Circle.Good, Circle.Needs, Circle.Paid];

    /// <summary>The variant for a number of players, or null when no match can be played with that many (IKI-40-R1).</summary>
    public static Variant? VariantFor(int playerCount, IRuleSet? rules = null) => (rules ?? ShippedRules.Standard).RowFor(playerCount)?.Variant;

    /// <summary>
    /// The writing slots of a match. Each slot's circle is circle number (author seat + subject seat + slot index)
    /// modulo 4, so that every subject is offered a near-even spread of circles (IKI-19-R2). Seats here are the
    /// players' places in seat order, counted from 0.
    /// </summary>
    /// <remarks>With anti-ikigai, the last half, rounded down, of an author's slots about a subject are anti slots (IKI-60-R3).</remarks>
    public static List<WritingSlot> Allocate(IReadOnlyList<(PlayerId Player, int Seat)> players, Variant variant, IRuleSet? rules = null, bool antiIkigai = false)
    {
        var ordered = players.OrderBy(p => p.Seat).Select(p => p.Player).ToList();
        var row = (rules ?? ShippedRules.Standard).RowFor(ordered.Count)
            ?? throw new ArgumentException("No match can be played with that many players.", nameof(players));
        var slots = new List<WritingSlot>();
        for (var author = 0; author < ordered.Count; author++)
        {
            foreach (var subject in SubjectsOf(author, ordered.Count, variant, row.AuthorsPerSubject))
                for (var index = 0; index < row.SlotsPerSubject; index++)
                    slots.Add(new WritingSlot($"s{slots.Count + 1}", ordered[author], ordered[subject], Order[(author + subject + index) % Order.Length])
                    {
                        Anti = antiIkigai && index >= row.SlotsPerSubject - row.SlotsPerSubject / 2,
                    });
        }
        return slots;
    }

    /// <summary>Who an author writes about: everyone else, or in a large group the next few seats, wrapping round (IKI-40-R11).</summary>
    private static IEnumerable<int> SubjectsOf(int author, int count, Variant variant, int authorsPerSubject) =>
        variant == Variant.LargeGroup
            ? Enumerable.Range(1, authorsPerSubject).Select(step => (author + step) % count)
            : Enumerable.Range(0, count).Where(subject => subject != author);
}

/// <summary>Scores a match from its boards and votes (IKI-22). The same inputs always give the same result (IKI-22-R8).</summary>
public static class ScoreCalculator
{
    /// <summary>The point values come from the rule set; with none given, from the standard one (IKI-50-R2).</summary>
    public static Scoreboard Calculate(IReadOnlyList<MatchCard> cards, IReadOnlyList<Vote> votes, IReadOnlyList<PlayerId> players, IRuleSet? rules = null)
    {
        var points = rules ?? ShippedRules.Standard;
        // A card that was not chosen, or that the host removed, earns nothing and its votes count for nothing (IKI-22-R3).
        var scoring = cards.Where(c => c.IsChosen).ToList();
        int VotesFor(MatchCard card, VoteCategory category) => votes.Count(v => v.Card == card.Id && v.Category == category);

        var totals = players.Select(player =>
        {
            var written = scoring.Where(c => c.Author == player).ToList();
            var fromChoices = written.Sum(c => c.Circles!.Count * points.PointsPerCircle);
            var fromFunniest = written.Sum(c => VotesFor(c, VoteCategory.Funniest) * points.PointsPerVote);
            var fromAccurate = written.Sum(c => VotesFor(c, VoteCategory.Accurate) * points.PointsPerVote);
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
