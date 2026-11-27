// Requirements: IKI-22-R1, IKI-22-R2, IKI-22-R3, IKI-22-R4, IKI-22-R5, IKI-22-R6, IKI-22-R7, IKI-22-R8, IKI-14-R7
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

public class ScoreCalculatorTests
{
    private static readonly PlayerId Ana = P(0), Ben = P(1), Cy = P(2), Di = P(3);
    private static readonly PlayerId[] Players = [Ana, Ben, Cy, Di];
    private int _nextCard = 1;

    private MatchCard Card(PlayerId author, PlayerId subject, params Circle[] circles)
    {
        var card = new MatchCard($"c{_nextCard++}", author, subject, Circle.Love, CardText.Create("A card"));
        if (circles.Length > 0) card.Place(CircleSet.Of(circles));
        return card;
    }

    private static IEnumerable<Vote> Votes(MatchCard card, VoteCategory category, params PlayerId[] voters) =>
        voters.Select(voter => new Vote(voter, card.Subject, category, card.Id));

    private static ScoreLine Line(Scoreboard board, PlayerId player) => board.Lines.Single(l => l.Player == player);

    [Fact]
    [Trait("Requirement", "IKI-22-R1")]
    public void The_worked_example_gives_Ana_14_points()
    {
        var wifi = Card(Ana, Ben, Circle.Good, Circle.Needs, Circle.Paid);
        var napping = Card(Ana, Ben, Circle.Love);
        var spices = Card(Ana, Ben);
        var votes = Votes(wifi, VoteCategory.Accurate, Ben, Cy).Concat(Votes(napping, VoteCategory.Funniest, Ben, Cy, Di)).ToList();

        var board = ScoreCalculator.Calculate([wifi, napping, spices], votes, Players);

        var ana = Line(board, Ana);
        Assert.Equal((4, 6, 4, 14), (ana.FromChoices, ana.FromFunniest, ana.FromAccurate, ana.Total));
        Assert.Equal(1, ana.Rank);
        Assert.Equal([Ana], board.Winners);
    }

    [Fact]
    [Trait("Requirement", "IKI-22-R1")]
    public void A_card_in_all_four_circles_with_no_votes_earns_four_points()
    {
        var board = ScoreCalculator.Calculate([Card(Ana, Ben, Circle.Love, Circle.Good, Circle.Needs, Circle.Paid)], [], Players);
        Assert.Equal(4, Line(board, Ana).Total);
    }

    [Fact]
    [Trait("Requirement", "IKI-22-R3")]
    public void A_card_that_was_not_chosen_or_was_removed_earns_nothing_whatever_its_votes()
    {
        var unchosen = Card(Ana, Ben);
        var removed = Card(Cy, Ben, Circle.Love);
        removed.Remove();
        var votes = Votes(unchosen, VoteCategory.Funniest, Cy).Concat(Votes(removed, VoteCategory.Accurate, Ana, Di)).ToList();
        var board = ScoreCalculator.Calculate([unchosen, removed], votes, Players);
        Assert.All(board.Lines, line => Assert.Equal(0, line.Total));
        Assert.Empty(board.FunniestCards);
        Assert.Empty(board.MostAccurateCards);
    }

    [Fact]
    [Trait("Requirement", "IKI-22-R5")]
    public void Equal_totals_share_a_rank_and_every_first_place_is_a_winner()
    {
        // Ana 21 and Ben 21, Cy 18, Di 0.
        var cards = new List<MatchCard>();
        var votes = new List<Vote>();
        void Give(PlayerId author, PlayerId subject, int points)
        {
            for (; points >= 4; points -= 4) cards.Add(Card(author, subject, Circle.Love, Circle.Good, Circle.Needs, Circle.Paid));
            if (points > 0) cards.Add(Card(author, subject, Enum.GetValues<Circle>().Take(points).ToArray()));
        }
        Give(Ana, Di, 21);
        Give(Ben, Di, 21);
        Give(Cy, Di, 18);

        var board = ScoreCalculator.Calculate(cards, votes, Players);

        Assert.Equal([(Ana, 21, 1), (Ben, 21, 1), (Cy, 18, 3), (Di, 0, 4)], board.Lines.Select(l => (l.Player, l.Total, l.Rank)));
        Assert.Equal([Ana, Ben], board.Winners);
    }

    [Fact]
    [Trait("Requirement", "IKI-22-R6")]
    public void Each_line_splits_its_total_into_three_parts_that_add_up()
    {
        var board = Scores().Match!.Scoreboard!;
        Assert.Equal(4, board.Lines.Count);
        Assert.All(board.Lines, line => Assert.Equal(line.Total, line.FromChoices + line.FromFunniest + line.FromAccurate));
        Assert.Contains(board.Lines, line => line.FromFunniest > 0 && line.FromAccurate > 0);
        // A player earns nothing from their own board: points come only from cards they wrote.
        Assert.Equal(board.Lines.Sum(l => l.FromChoices), Scores().Match!.Cards.Where(c => c.IsChosen).Sum(c => c.Circles!.Count));
    }

    [Fact]
    [Trait("Requirement", "IKI-22-R7")]
    public void The_awards_go_to_the_cards_with_the_most_votes_and_are_shared_on_a_tie()
    {
        var one = Card(Ana, Ben, Circle.Love);
        var two = Card(Cy, Ben, Circle.Love);
        var three = Card(Di, Ana, Circle.Love);
        var votes = Votes(one, VoteCategory.Funniest, Ben, Cy).Concat(Votes(two, VoteCategory.Funniest, Ana, Di)).Concat(Votes(three, VoteCategory.Funniest, Ben))
            .Concat(Votes(three, VoteCategory.Accurate, Ben, Cy, Ana)).ToList();
        var board = ScoreCalculator.Calculate([one, two, three], votes, Players);
        Assert.Equal([one.Id, two.Id], board.FunniestCards);
        Assert.Equal([three.Id], board.MostAccurateCards);
    }

    [Fact]
    [Trait("Requirement", "IKI-22-R8")]
    public void The_same_boards_and_votes_always_give_the_same_scores()
    {
        var first = Scores().Match!;
        var again = ScoreCalculator.Calculate(first.Cards, first.Votes, first.Players.Select(p => p.Id).ToList());
        Assert.Equal(first.Scoreboard!.Lines, again.Lines);
        Assert.Equal(first.Scoreboard.Winners, again.Winners);
        Assert.Equal(first.Scoreboard.FunniestCards, again.FunniestCards);
    }
}
