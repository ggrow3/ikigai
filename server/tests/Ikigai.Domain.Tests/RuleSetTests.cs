// Requirements: IKI-50-R1, IKI-50-R2, IKI-50-R3, IKI-50-R6, IKI-50-R7, IKI-50-R10, IKI-50-R11
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;
using static Ikigai.Domain.Tests.A;

namespace Ikigai.Domain.Tests;

/// <summary>Rule sets for the tests: the one in use can be changed, as when a new version is published.</summary>
public sealed class TestRuleSets(params IRuleSet[] sets) : IRuleSets
{
    private readonly List<IRuleSet> _sets = [.. sets];
    public IRuleSet Current { get; private set; } = sets[^1];
    public IRuleSet? Find(string id, int version) => _sets.FirstOrDefault(s => s.Id == id && s.Version == version);

    public void Publish(IRuleSet next)
    {
        _sets.Add(next);
        Current = next;
    }
}

/// <summary>
/// A second rule set, used by the tests only. Every one of its numbers differs from the standard rule set's, so a
/// number left written in the code shows up as a failing test (IKI-50-R1).
/// </summary>
public static class House
{
    public static readonly RuleValues Values = new(
        [
            new PlayerRow(2, 2, Variant.Duo, 6, 1, 1),
            new PlayerRow(3, 3, Variant.Standard, 4, 2, 1),
            new PlayerRow(4, 4, Variant.Standard, 3, 3, 1),
            new PlayerRow(5, 10, Variant.LargeGroup, 2, 3, 2),
        ],
        new PointValues(2, 3),
        new TimerValues(new Limits(300, 120, 480), new Limits(150, 60, 240), new Limits(30, 10, 60), 10, 60, 8),
        new ChoiceValues(new Limits(75, 50, 100), 3),
        ShowAuthors: false);

    public static IRuleSet Rules(int version = 1, RuleValues? values = null) => new RuleSet("house", version, "House rules", values ?? Values);
}

public class RuleSetTests
{
    private static readonly string[] Names = ["Ana", "Ben", "Cy", "Di", "Eve", "Flo", "Gus", "Hal", "Ida", "Jo", "Kit", "Lu", "Mo", "Nia", "Oz", "Pip"];
    private static readonly IRuleSet Standard = ShippedRules.Standard;

    private static Room Lobby(IRuleSets sets, int players)
    {
        var room = Room.Create(Code(), P(0), Name(Names[0]), Now, sets);
        for (var seat = 1; seat < players; seat++) Ok(room.Seat(P(seat), Name(Names[seat]), Now));
        return room;
    }

    /// <summary>Plays a match as far as a phase: every slot written, as many cards chosen as may be in two circles, every vote given.</summary>
    private static Room Played(IRuleSets sets, int players, Phase upTo = Phase.Scores) => PlayOn(Lobby(sets, players), upTo);

    private static Room PlayOn(Room room, Phase upTo)
    {
        if (room.Phase == Phase.Lobby) Ok(room.StartMatch(P(0), Now, Random()));
        if (upTo == Phase.Writing) return room;
        if (room.Phase == Phase.Writing)
        {
            foreach (var slot in room.Match!.Slots.ToList()) Ok(room.SaveSlot(slot.Author, slot.Id, $"About {slot.Subject.Value} {slot.Id}", Now));
            foreach (var player in room.Match.Players.ToList()) Ok(room.SetReady(player.Id, true, Random(), Now));
        }
        if (upTo == Phase.Building) return room;
        if (room.Phase == Phase.Building)
        {
            foreach (var board in room.Match!.Boards.ToList())
            {
                foreach (var card in room.Match.HandOf(board.Subject).Take(board.ChoiceLimit).ToList())
                    Ok(room.PlaceCard(board.Subject, card.Id, [Circle.Love, Circle.Good], Now));
                Ok(room.SubmitBoard(board.Subject, Now));
            }
        }
        if (upTo == Phase.Voting) return room;
        for (var guard = 0; room.Phase == Phase.Voting && guard < 100; guard++)
        {
            var match = room.Match!;
            foreach (var voter in match.Players.Select(p => p.Id).ToList())
            {
                if (room.Phase != Phase.Voting) break;
                var boards = match.Variant == Variant.Standard ? match.OpenBoards : match.BoardsOpenTo(voter);
                foreach (var subject in boards.ToList())
                {
                    if (room.Phase != Phase.Voting || !match.OpenBoards.Contains(subject)) break;
                    var card = match.BoardOf(subject).FirstOrDefault(c => c.Author != voter);
                    if (card is null) continue;
                    foreach (var category in Enum.GetValues<VoteCategory>())
                        if (room.Phase == Phase.Voting && match.OpenBoards.Contains(subject)) Ok(room.CastVote(voter, subject, category, card.Id, Now));
                }
            }
            // Whoever is still waited for runs out of time.
            if (room.Phase == Phase.Voting && room.Deadline is { } deadline) room.AdvanceIfDue(Random(), deadline);
        }
        if (upTo == Phase.Reveal) return room;
        for (var guard = 0; room.Phase == Phase.Reveal && guard < 100; guard++) Ok(room.NextReveal(P(0), Now));
        return room;
    }

    public static TheoryData<string, int, int> EveryRuleSetAndPlayerCount()
    {
        var cases = new TheoryData<string, int, int>();
        foreach (var rules in ShippedRules.All.Sets.Append(House.Rules()))
            for (var players = rules.MinPlayers; players <= rules.MaxPlayers; players++) cases.Add(rules.Id, rules.Version, players);
        return cases;
    }

    private static IRuleSet Named(string id, int version) => id == "house" ? House.Rules(version) : ShippedRules.All.Find(id, version)!;

    [Fact]
    [Trait("Requirement", "IKI-50-R4")]
    public void The_standard_rule_set_holds_the_numbers_of_the_tickets()
    {
        Assert.Equal(("standard", 1), (Standard.Id, Standard.Version));
        Assert.Equal((2, 16), (Standard.MinPlayers, Standard.MaxPlayers));
        Assert.Equal(
            [(2, Variant.Duo, 8, 1, 1), (3, Variant.Standard, 6, 2, 1), (4, Variant.Standard, 4, 3, 1), (5, Variant.Standard, 3, 4, 1), (6, Variant.Standard, 3, 5, 1),
             (7, Variant.Standard, 2, 6, 1), (8, Variant.Standard, 2, 7, 1), (9, Variant.LargeGroup, 3, 4, 3), (16, Variant.LargeGroup, 3, 4, 3)],
            new[] { 2, 3, 4, 5, 6, 7, 8, 9, 16 }.Select(n => Standard.RowFor(n)!).Select((r, i) => (new[] { 2, 3, 4, 5, 6, 7, 8, 9, 16 }[i], r.Variant, r.SlotsPerSubject, r.AuthorsPerSubject, r.VotesPerCategory)));
        Assert.Null(Standard.RowFor(1));
        Assert.Null(Standard.RowFor(17));
        Assert.Equal((1, 2), (Standard.PointsPerCircle, Standard.PointsPerVote));
        Assert.Equal(new MatchSettings(360, 180, 45, 50, true), Standard.DefaultSettings);
        Assert.Equal(TimeSpan.FromSeconds(15), Standard.RevealTimePerBoard);
        Assert.Equal([TimeSpan.FromSeconds(180), TimeSpan.FromSeconds(300), TimeSpan.FromSeconds(300)], new[] { 9, 15, 16 }.Select(Standard.GalleryTime));
        Assert.Equal([0, 1, 2, 3, 2, 3, 6], new[] { 0, 1, 2, 3, 4, 5, 12 }.Select(hand => Standard.ChoiceLimit(hand, 50)));
    }

    [Theory]
    [Trait("Requirement", "IKI-50-R2")]
    [InlineData(180, 120, 20, 25, true)]
    [InlineData(600, 300, 90, 100, true)]
    [InlineData(179, 180, 45, 50, false)]
    [InlineData(601, 180, 45, 50, false)]
    [InlineData(360, 119, 45, 50, false)]
    [InlineData(360, 301, 45, 50, false)]
    [InlineData(360, 180, 19, 50, false)]
    [InlineData(360, 180, 91, 50, false)]
    [InlineData(360, 180, 45, 24, false)]
    [InlineData(360, 180, 45, 101, false)]
    public void The_standard_rule_set_allows_settings_within_the_limits_of_the_tickets(int writing, int building, int voting, int percent, bool allowed) =>
        Assert.Equal(allowed, Standard.Allows(new MatchSettings(writing, building, voting, percent, true)));

    [Fact]
    [Trait("Requirement", "IKI-50-R2")]
    public void A_room_takes_its_settings_and_their_limits_from_its_rule_set()
    {
        var room = Lobby(new TestRuleSets(House.Rules()), 3);
        Assert.Equal(new MatchSettings(300, 150, 30, 75, false), room.Settings);
        Assert.Equal("house", room.Rules.Id);

        // The house limits are not the standard ones: 10 minutes of writing is within the standard range only.
        Refused(ErrorCode.WrongPhase, room.ChangeSettings(P(0), MatchSettings.Default with { WritingSeconds = 600 }, Now));
        Refused(ErrorCode.WrongPhase, room.ChangeSettings(P(0), room.Settings with { WritingSeconds = 481 }, Now));
        Refused(ErrorCode.WrongPhase, room.ChangeSettings(P(0), room.Settings with { ChoicePercent = 49 }, Now));
        Ok(room.ChangeSettings(P(0), new MatchSettings(120, 60, 10, 50, true), Now));
        Ok(room.ChangeSettings(P(0), new MatchSettings(480, 240, 60, 100, true), Now));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R2")]
    public void The_variant_and_the_slots_follow_the_rule_set()
    {
        var sets = new TestRuleSets(House.Rules());
        Assert.Equal([Variant.Duo, Variant.Standard, Variant.Standard, Variant.LargeGroup, Variant.LargeGroup], new[] { 2, 3, 4, 5, 10 }.Select(n => SlotAllocator.VariantFor(n, sets.Current)!.Value));
        Assert.Null(SlotAllocator.VariantFor(11, sets.Current));

        // Five players are a large group under the house rules: each writes 2 cards about each of the next 3.
        var five = Played(sets, 5, Phase.Writing);
        Assert.Equal(Variant.LargeGroup, five.Match!.Variant);
        Assert.All(five.Match.Players, p => Assert.Equal(6, five.Match.Slots.Count(s => s.Author == p.Id)));
        Assert.All(five.Match.Players, p => Assert.Equal(3, five.Match.Slots.Where(s => s.Subject == p.Id).Select(s => s.Author).Distinct().Count()));
        Assert.Equal(Now.AddSeconds(300), five.Deadline);

        // Under the standard rules five players play the Standard variant: 3 cards about each of the other 4.
        var standard = Played(ShippedRules.All, 5, Phase.Writing);
        Assert.Equal(Variant.Standard, standard.Match!.Variant);
        Assert.All(standard.Match.Players, p => Assert.Equal(12, standard.Match.Slots.Count(s => s.Author == p.Id)));

        Assert.Equal(6, Played(sets, 2, Phase.Writing).Match!.Slots.Count(s => s.Author == P(0)));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R2")]
    public void A_match_cannot_start_with_more_players_than_the_rule_set_has_a_row_for()
    {
        var room = Lobby(new TestRuleSets(House.Rules()), 11);
        Refused(ErrorCode.RoomFull, room.StartMatch(P(0), Now, Random()));
        Ok(room.Leave(P(10), Now));
        Ok(room.StartMatch(P(0), Now, Random()));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R2")]
    public void The_choice_limit_follows_the_rule_set()
    {
        var house = House.Rules();
        Assert.Equal([0, 1, 2, 3, 3, 6, 8], new[] { 0, 1, 2, 3, 4, 8, 8 }.Zip([75, 75, 75, 75, 75, 75, 100], house.ChoiceLimit));

        // Three house players: each receives 2 authors x 4 cards = 8, and may choose 75% of them.
        var room = Played(new TestRuleSets(House.Rules()), 3, Phase.Building);
        Assert.All(room.Match!.Boards, board => Assert.Equal(6, board.ChoiceLimit));
        Assert.Equal(Now.AddSeconds(150), room.Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R2")]
    public void The_points_follow_the_rule_set()
    {
        var house = Played(new TestRuleSets(House.Rules()), 3);
        var standard = Played(ShippedRules.All, 3);
        Assert.Equal(Phase.Scores, house.Phase);
        Assert.Equal(Phase.Scores, standard.Phase);
        foreach (var (room, perCircle, perVote) in new[] { (house, 2, 3), (standard, 1, 2) })
        {
            var match = room.Match!;
            foreach (var line in match.Scoreboard!.Lines)
            {
                var chosen = match.Cards.Where(c => c.Author == line.Player && c.IsChosen).ToList();
                Assert.NotEmpty(chosen);
                Assert.Equal(perCircle * chosen.Sum(c => c.Circles!.Count), line.FromChoices);
                Assert.Equal(perVote * chosen.Sum(c => match.VotesFor(c.Id, VoteCategory.Funniest)), line.FromFunniest);
                Assert.Equal(perVote * chosen.Sum(c => match.VotesFor(c.Id, VoteCategory.Accurate)), line.FromAccurate);
            }
            Assert.Contains(match.Scoreboard.Lines, line => line.FromFunniest > 0);
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R2")]
    public void The_votes_and_the_times_of_a_large_group_follow_the_rule_set()
    {
        var room = Played(new TestRuleSets(House.Rules()), 5, Phase.Voting);
        Assert.Equal(Phase.Voting, room.Phase);
        var match = room.Match!;
        Assert.Equal(5, match.OpenBoards.Count);
        // 10 seconds a board under the house rules, where the standard rules give 20.
        Assert.Equal(Now.AddSeconds(50), room.Deadline);
        Assert.Equal(2, match.VotesLeft(P(0), VoteCategory.Funniest));

        // A third vote of a kind moves the earliest of the two.
        var boards = match.BoardsOpenTo(P(0)).Take(3).ToList();
        Assert.Equal(3, boards.Count);
        foreach (var subject in boards) Ok(room.CastVote(P(0), subject, VoteCategory.Funniest, match.BoardOf(subject).First(c => c.Author != P(0)).Id, Now));
        Assert.Equal(boards.Skip(1), match.Votes.Where(v => v.Voter == P(0) && v.Category == VoteCategory.Funniest).Select(v => v.Subject));
        Assert.Equal(0, match.VotesLeft(P(0), VoteCategory.Funniest));

        var reveal = PlayOn(room, Phase.Reveal);
        Assert.Equal(Phase.Reveal, reveal.Phase);
        Assert.Equal(Now.AddSeconds(8), reveal.Deadline);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R6")]
    public void A_match_records_its_rule_set_when_it_starts_and_the_lobby_records_none()
    {
        var sets = new TestRuleSets(House.Rules(1));
        var room = Lobby(sets, 3);
        Assert.Null(room.ToState().RuleSetId);
        PlayOn(room, Phase.Writing);
        Assert.Equal(("house", 1), (room.ToState().RuleSetId, room.ToState().RuleSetVersion));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R7")]
    public void A_match_in_progress_finishes_under_the_version_it_started_with_and_the_next_starts_under_the_new_one()
    {
        var sets = new TestRuleSets(House.Rules(1));
        var room = Played(sets, 3, Phase.Building);

        // Version 2 is published while the match goes on: 5 points for a circle in place of 2, and a wider writing time.
        sets.Publish(House.Rules(2, House.Values with { Points = new PointValues(5, 3), Timers = House.Values.Timers with { WritingSeconds = new Limits(200, 100, 480) } }));
        Assert.Equal(1, room.Rules.Version);

        // The room is written down and read back, as it is between any two commands.
        room = Room.Restore(room.ToState(), sets);
        Assert.Equal(1, room.Rules.Version);
        PlayOn(room, Phase.Scores);
        Assert.Equal(Phase.Scores, room.Phase);
        Assert.All(room.Match!.Scoreboard!.Lines, line => Assert.Equal(2 * room.Match.Cards.Where(c => c.Author == line.Player && c.IsChosen).Sum(c => c.Circles!.Count), line.FromChoices));
        Assert.Equal(1, Room.Restore(room.ToState(), sets).Rules.Version);

        Ok(room.PlayAgain(P(0), Now));
        Assert.Equal(2, room.Rules.Version);
        Ok(room.ChangeSettings(P(0), room.Settings with { WritingSeconds = 100 }, Now));
        PlayOn(room, Phase.Scores);
        Assert.Equal(("house", 2), (room.ToState().RuleSetId, room.ToState().RuleSetVersion));
        Assert.All(room.Match!.Scoreboard!.Lines, line => Assert.Equal(5 * room.Match.Cards.Where(c => c.Author == line.Player && c.IsChosen).Sum(c => c.Circles!.Count), line.FromChoices));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R7")]
    public void Settings_the_new_version_does_not_allow_go_back_to_its_starting_values_when_the_next_match_starts()
    {
        var sets = new TestRuleSets(House.Rules(1));
        var room = Lobby(sets, 3);
        Ok(room.ChangeSettings(P(0), room.Settings with { VotingSeconds = 60 }, Now));
        sets.Publish(House.Rules(2, House.Values with { Timers = House.Values.Timers with { VotingSeconds = new Limits(20, 10, 40) } }));
        room.TakeEvents();
        Ok(room.StartMatch(P(0), Now, Random()));
        Assert.Equal(20, room.Settings.VotingSeconds);
        Assert.Contains(room.TakeEvents(), e => e is SettingsChanged);
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R6")]
    public void A_match_written_down_before_rule_sets_were_recorded_goes_on_under_the_first_standard_rule_set()
    {
        var state = A.Building(4).ToState() with { RuleSetId = null, RuleSetVersion = 0 };
        var room = Room.Restore(state);
        Assert.Equal(("standard", 1), (room.Rules.Id, room.Rules.Version));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R7")]
    public void A_match_whose_rule_set_the_server_does_not_have_is_not_read_under_another()
    {
        var state = Played(new TestRuleSets(House.Rules()), 3, Phase.Building).ToState();
        var wrong = Assert.Throws<RuleSetInvalidException>(() => Room.Restore(state, ShippedRules.All));
        Assert.Contains("house version 1", wrong.Message);
    }

    [Theory]
    [Trait("Requirement", "IKI-50-R11")]
    [MemberData(nameof(EveryRuleSetAndPlayerCount))]
    public void A_whole_match_can_be_played_under_every_rule_set_with_every_number_of_players(string id, int version, int players)
    {
        var rules = Named(id, version);
        var row = rules.RowFor(players)!;
        var room = Played(new TestRuleSets(rules), players, Phase.Building);
        var match = room.Match!;
        Assert.Equal(row.Variant, match.Variant);
        Assert.All(match.Players, p => Assert.Equal(row.SlotsPerSubject * row.AuthorsPerSubject, match.Slots.Count(s => s.Author == p.Id)));
        Assert.All(match.Players, p => Assert.Equal(row.SlotsPerSubject * row.AuthorsPerSubject, match.HandOf(p.Id).Count));
        Assert.All(match.Boards, board => Assert.Equal(rules.ChoiceLimit(match.HandOf(board.Subject).Count, room.Settings.ChoicePercent), board.ChoiceLimit));

        PlayOn(room, Phase.Scores);
        Assert.Equal(Phase.Scores, room.Phase);
        var board = match.Scoreboard!;
        Assert.Equal(players, board.Lines.Count);
        Assert.All(board.Lines, line => Assert.Equal(line.FromChoices + line.FromFunniest + line.FromAccurate, line.Total));
        Assert.Equal(rules.PointsPerCircle * match.Cards.Where(c => c.IsChosen).Sum(c => c.Circles!.Count), board.Lines.Sum(l => l.FromChoices));
        Assert.Equal(rules.PointsPerVote * match.Votes.Count, board.Lines.Sum(l => l.FromFunniest + l.FromAccurate));
        Assert.NotEmpty(match.Votes);
        Assert.All(match.Players, p => Assert.True(match.Votes.Count(v => v.Voter == p.Id && v.Category == VoteCategory.Funniest) <= Math.Max(row.VotesPerCategory, match.Variant == Variant.Standard ? players : 0)));

        // Written down and read back, it is the same match under the same rule set.
        var again = Room.Restore(room.ToState(), new TestRuleSets(rules));
        Assert.Equal((rules.Id, rules.Version), (again.Rules.Id, again.Rules.Version));
        Assert.Equal(board.Lines, again.Match!.Scoreboard!.Lines);
    }

    private const string Document = """
        {
          "id": "house", "version": 3, "name": "House rules",
          "rules": {
            "variants": [
              {"from": 2, "to": 2, "variant": "Duo", "slotsPerSubject": 6, "authorsPerSubject": 1, "votesPerCategory": 1},
              {"from": 3, "to": 9, "variant": "LargeGroup", "slotsPerSubject": 2, "authorsPerSubject": 2, "votesPerCategory": 2}
            ],
            "points": {"perCircle": 2, "perVote": 3},
            "timers": {
              "writingSeconds": {"default": 300, "min": 120, "max": 480},
              "buildingSeconds": {"default": 150, "min": 60, "max": 240},
              "votingSeconds": {"default": 30, "min": 10, "max": 60},
              "gallerySecondsPerBoard": 10, "gallerySecondsCap": 60, "revealSecondsPerBoard": 8
            },
            "choice": {"percent": {"default": 75, "min": 50, "max": 100}, "wholeHandBelow": 3},
            "showAuthors": false
          }
        }
        """;

    [Fact]
    [Trait("Requirement", "IKI-50-R3")]
    public void A_document_is_read_into_a_rule_set_with_its_id_version_and_values()
    {
        var rules = RuleSet.Read(Document);
        Assert.Equal(("house", 3, "House rules"), (rules.Id, rules.Version, rules.Name));
        Assert.Equal((2, 9), (rules.MinPlayers, rules.MaxPlayers));
        Assert.Equal(new PlayerRow(3, 9, Variant.LargeGroup, 2, 2, 2), rules.RowFor(7));
        Assert.Equal((2, 3), (rules.PointsPerCircle, rules.PointsPerVote));
        Assert.Equal(new MatchSettings(300, 150, 30, 75, false), rules.DefaultSettings);
        Assert.Equal(TimeSpan.FromSeconds(8), rules.RevealTimePerBoard);
        Assert.Equal(TimeSpan.FromSeconds(60), rules.GalleryTime(9));
    }

    [Theory]
    [Trait("Requirement", "IKI-50-R10")]
    [InlineData("\"perCircle\": 2", "\"perCircle\": \"1 + 1\"")]
    [InlineData("\"perCircle\": 2", "\"perCircle\": \"2\"")]
    [InlineData("\"perCircle\": 2", "\"perCircle\": 2.5")]
    [InlineData("\"perCircle\": 2", "\"perCircle\": {\"formula\": \"circles * 2\"}")]
    [InlineData("\"perCircle\": 2", "\"perCircle\": null")]
    [InlineData("\"perCircle\": 2, ", "")]
    [InlineData("\"perVote\": 3", "\"perVote\": 3, \"script\": \"players * 2\"")]
    [InlineData("\"showAuthors\": false", "\"showAuthors\": \"players > 4\"")]
    [InlineData("\"variant\": \"Duo\"", "\"variant\": \"Trio\"")]
    [InlineData("\"variant\": \"Duo\"", "\"variant\": 0")]
    [InlineData("\"gallerySecondsCap\": 60", "\"gallerySecondsCap\": \"boards * 10\"")]
    [InlineData("\"version\": 3", "\"version\": 0")]
    [InlineData("\"id\": \"house\"", "\"id\": \"\"")]
    public void A_document_with_an_expression_a_missing_value_or_an_unknown_name_is_refused(string from, string to)
    {
        Assert.Contains(from, Document);
        Assert.Throws<RuleSetInvalidException>(() => RuleSet.Read(Document.Replace(from, to)));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R10")]
    public void Text_that_is_not_a_document_is_refused()
    {
        Assert.Throws<RuleSetInvalidException>(() => RuleSet.Read("players => players * 2"));
        Assert.Throws<RuleSetInvalidException>(() => RuleSet.Read("null"));
        Assert.Throws<RuleSetInvalidException>(() => RuleSet.Read("[]"));
    }

    public static TheoryData<string, RuleValues> ValuesThatCannotMakeAGame()
    {
        var v = House.Values;
        PlayerRow[] With(int index, PlayerRow row) => v.Variants.Select((r, i) => i == index ? row : r).ToArray();
        return new TheoryData<string, RuleValues>
        {
            { "no rows", v with { Variants = [] } },
            { "two rows for four players", v with { Variants = [.. v.Variants.Take(3), new PlayerRow(4, 4, Variant.Standard, 2, 3, 1), v.Variants[3]] } },
            { "no row for four players", v with { Variants = [v.Variants[0], v.Variants[1], v.Variants[3]] } },
            { "one player", v with { Variants = [new PlayerRow(1, 2, Variant.Duo, 6, 1, 1), .. v.Variants.Skip(1)] } },
            { "more players than seats", v with { Variants = With(3, new PlayerRow(5, 17, Variant.LargeGroup, 2, 3, 2)) } },
            { "Duo for three", v with { Variants = With(1, new PlayerRow(3, 3, Variant.Duo, 4, 2, 1)) } },
            { "no cards to write", v with { Variants = With(1, new PlayerRow(3, 3, Variant.Standard, 0, 2, 1)) } },
            { "more authors than other players", v with { Variants = With(3, new PlayerRow(5, 10, Variant.LargeGroup, 2, 5, 2)) } },
            { "a Standard row for a run of players", v with { Variants = [v.Variants[0], new PlayerRow(3, 4, Variant.Standard, 4, 2, 1), v.Variants[3]] } },
            { "two votes a board in Standard", v with { Variants = With(1, new PlayerRow(3, 3, Variant.Standard, 4, 2, 2)) } },
            { "no votes", v with { Variants = With(3, new PlayerRow(5, 10, Variant.LargeGroup, 2, 3, 0)) } },
            { "a variant that does not exist", v with { Variants = With(1, new PlayerRow(3, 3, (Variant)7, 4, 2, 1)) } },
            { "points below 0", v with { Points = new PointValues(-1, 3) } },
            { "a start outside its range", v with { Timers = v.Timers with { WritingSeconds = new Limits(100, 120, 480) } } },
            { "a range the wrong way round", v with { Timers = v.Timers with { BuildingSeconds = new Limits(150, 240, 60) } } },
            { "a timer of no time", v with { Timers = v.Timers with { VotingSeconds = new Limits(0, 0, 60) } } },
            { "a share above the whole", v with { Choice = v.Choice with { Percent = new Limits(75, 50, 101) } } },
            { "a share of nothing", v with { Choice = v.Choice with { Percent = new Limits(0, 0, 100) } } },
            { "a cap below one board", v with { Timers = v.Timers with { GallerySecondsCap = 5 } } },
            { "no reveal time", v with { Timers = v.Timers with { RevealSecondsPerBoard = 0 } } },
            { "a small hand below 0", v with { Choice = v.Choice with { WholeHandBelow = -1 } } },
        };
    }

    [Theory]
    [Trait("Requirement", "IKI-50-R5")]
    [MemberData(nameof(ValuesThatCannotMakeAGame))]
    public void Values_that_cannot_make_a_game_are_refused(string what, RuleValues values)
    {
        Assert.True(RuleSet.ProblemsIn(values).Count > 0, what);
        Assert.Throws<RuleSetInvalidException>(() => new RuleSet("house", 1, "House rules", values));
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R5")]
    public void The_house_values_and_the_standard_values_can_make_a_game()
    {
        Assert.Empty(RuleSet.ProblemsIn(House.Values));
        Assert.Empty(RuleSet.ProblemsIn(Standard.Values));
    }

    private static string DomainFolder([CallerFilePath] string here = "") =>
        Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "..", "..", "src", "Ikigai.Domain"));

    [Fact]
    [Trait("Requirement", "IKI-50-R1")]
    public void No_domain_source_file_writes_a_timer_of_the_standard_rules_as_a_number()
    {
        // The points and the table numbers are small numbers that code uses for other things too, so those are
        // shown by the tests above, which play under a rule set that differs in every one. The timers are numbers
        // nothing else uses.
        var timers = new Regex(@"(?<![\w.])(360|180|600|120|300|45|90)(?![\w.])");
        foreach (var file in Directory.GetFiles(DomainFolder(), "*.cs", SearchOption.AllDirectories).Where(f => !f.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}") && !f.Contains($"{Path.DirectorySeparatorChar}bin{Path.DirectorySeparatorChar}")))
        {
            var code = string.Join('\n', File.ReadAllLines(file).Select(line => line.Split("//")[0]));
            Assert.False(timers.IsMatch(code), $"{Path.GetFileName(file)} writes {timers.Match(code).Value}");
        }
    }

    [Fact]
    [Trait("Requirement", "IKI-50-R1")]
    public void The_constants_that_held_rule_numbers_are_gone_from_the_domain()
    {
        var domain = typeof(Room).Assembly;
        foreach (var (type, name) in new[] { (typeof(Room), "MinToStart"), (typeof(Room), "MaxToStart"), (typeof(Room), "GalleryTimePerBoard"), (typeof(Room), "GalleryTimeCap"),
                     (typeof(Room), "RevealTimePerBoard"), (typeof(Ikigai.Domain.Matches.Match), "GalleryVotes"), (typeof(SlotAllocator), "MinPlayers"), (typeof(SlotAllocator), "MaxPlayers"),
                     (typeof(SlotAllocator), "SmallHand"), (typeof(ScoreCalculator), "PointsPerCircle"), (typeof(ScoreCalculator), "PointsPerVote") })
            Assert.Empty(type.GetMember(name));
        Assert.Contains(domain.GetManifestResourceNames(), name => name.EndsWith("standard.v1.json", StringComparison.Ordinal));
    }
}
