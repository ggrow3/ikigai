using Ikigai.Domain.Identity;
using Ikigai.Domain.Matches;
using Ikigai.Domain.Shared;

namespace Ikigai.Application;

/// <summary>A message on its way out: to one player, or to the whole room when no player is named.</summary>
public sealed record Outgoing(PlayerId? To, string Name, object Payload);

/// <summary>
/// Builds what each player may see of a room (IKI-16-R5), and turns the room's domain events into the events of the
/// contract. This is where privacy is kept: an author is sent only at Reveal and only where authors are shown, and a
/// player is sent no other player's slot text, hand or votes before the rules make them public (IKI-25-R3,
/// IKI-25-R4).
/// </summary>
public static class ViewBuilder
{
    private static string Name(Circle circle) => circle.ToString().ToLowerInvariant();

    public static SettingsDto Settings(MatchSettings settings) =>
        new(settings.WritingSeconds / 60, settings.BuildingSeconds / 60, settings.VotingSeconds, settings.ChoicePercent, settings.ShowAuthors, settings.Introductions, settings.AntiIkigai);

    public static MatchSettings Settings(SettingsDto settings) =>
        new(settings.WritingMinutes * 60, settings.BuildingMinutes * 60, settings.VotingSeconds, settings.ChoicePercent, settings.ShowAuthors, settings.Introductions, settings.AntiIkigai);

    public static QuestionDto[] Questions(Room room) =>
        room.IntroductionQuestions.Select(q => new QuestionDto(q.Id, q.Kind.ToString().ToLowerInvariant(), q.Text)).ToArray();

    /// <summary>How many questions each seated player has answered: a count, never an answer (IKI-57-R8).</summary>
    public static AnsweredDto[] Answered(Room room) => room.Players.Select(p => new AnsweredDto(p.Id.Value, room.IntroductionAnswered(p.Id))).ToArray();

    /// <summary>The answers one author may read: those of the players they write about (IKI-57-R11).</summary>
    public static AnswerDto[] SubjectAnswers(Room room, PlayerId viewer) =>
        room.IntroductionsFor(viewer).Select(a => new AnswerDto(a.Player.Value, a.Question, a.Text)).ToArray();

    /// <summary>The introductions as one player may see them, or null in a room that has never had them on (IKI-57-R14).</summary>
    public static IntroductionDto? Introduction(Room room, PlayerId viewer)
    {
        if (room.IntroductionQuestions.Count == 0) return null;
        var mine = room.IntroductionQuestions.Where(q => room.IntroductionAnswer(viewer, q.Id) is not null)
            .Select(q => new AnswerDto(viewer.Value, q.Id, room.IntroductionAnswer(viewer, q.Id)!)).ToArray();
        return new IntroductionDto(Questions(room), Answered(room), mine, SubjectAnswers(room, viewer));
    }

    /// <summary>The values of a rule set, for the snapshot (IKI-50-R8).</summary>
    public static RulesDto Rules(IRuleSet rules)
    {
        static LimitsDto Of(Limits limits) => new(limits.Default, limits.Min, limits.Max);
        var values = rules.Values;
        return new RulesDto(
            rules.Id, rules.Version, rules.Name,
            values.Variants.Select(r => new PlayerRowDto(r.From, r.To, r.Variant.ToString(), r.SlotsPerSubject, r.AuthorsPerSubject, r.VotesPerCategory)).ToArray(),
            new PointsDto(values.Points.PerCircle, values.Points.PerVote),
            new TimersDto(Of(values.Timers.WritingSeconds), Of(values.Timers.BuildingSeconds), Of(values.Timers.VotingSeconds),
                values.Timers.GallerySecondsPerBoard, values.Timers.GallerySecondsCap, values.Timers.RevealSecondsPerBoard),
            new ChoiceDto(Of(values.Choice.Percent), values.Choice.WholeHandBelow), values.ShowAuthors);
    }

    public static PlayerSummary Summary(Room room, SeatedPlayer player)
    {
        var ready = room.Phase == Phase.Building ? room.Match?.BoardFor(player.Id)?.Submitted ?? false : player.Ready;
        var score = room.Match?.Scoreboard?.Lines.FirstOrDefault(l => l.Player == player.Id)?.Total ?? 0;
        return new PlayerSummary(player.Id.Value, player.Name.Value, player.Seat, player.Connected, ready, player.Spectator, score);
    }

    /// <summary>How far each player is in a timed phase: a count, never what they wrote or chose (IKI-19-R6).</summary>
    public static ProgressDto[] Progress(Room room, PlayerId? only = null)
    {
        var match = room.Match;
        if (match is null || room.Phase is not (Phase.Writing or Phase.Building)) return [];
        return match.Players.Where(p => only is null || p.Id == only).Select(player =>
        {
            if (room.Phase == Phase.Writing)
            {
                var (done, total) = match.SlotProgress(player.Id);
                return new ProgressDto(player.Id.Value, done, total, player.Ready);
            }
            var board = match.BoardFor(player.Id);
            return new ProgressDto(player.Id.Value, match.BoardOf(player.Id).Count, board?.ChoiceLimit ?? 0, board?.Submitted ?? true);
        }).ToArray();
    }

    public static SlotDto[] SlotsOf(Room room, PlayerId author) =>
        room.Match?.Slots.Where(s => s.Author == author).Select(s => new SlotDto(s.Id, s.Subject.Value, Name(s.Circle), s.Text, s.Anti)).ToArray() ?? [];

    private static string[] Circles(MatchCard card) => card.Circles?.Circles.Select(Name).ToArray() ?? [];

    /// <summary>In Duo nothing hides an author: each player knows who wrote their cards (IKI-40-R7).</summary>
    private static bool AuthorsKnown(Room room) => room.Match?.Variant == Variant.Duo;

    /// <summary>A card before the reveal: with no author on it, except in Duo.</summary>
    private static CardDto Hidden(Room room, MatchCard card) =>
        new(card.Id, card.Text.Value, Name(card.SuggestedCircle), Circles(card), AuthorsKnown(room) ? card.Author.Value : "", card.Anti);

    private static RevealedCardDto Revealed(Room room, MatchCard card) => new(
        card.Id, card.Text.Value, Name(card.SuggestedCircle), Circles(card), room.Settings.ShowAuthors || AuthorsKnown(room) ? card.Author.Value : "",
        room.Match!.VotesFor(card.Id, VoteCategory.Funniest), room.Match.VotesFor(card.Id, VoteCategory.Accurate), card.Anti);

    public static CardDto[] HandOf(Room room, PlayerId subject) => room.Match?.HandOf(subject).Select(card => Hidden(room, card)).ToArray() ?? [];

    public static int ChoiceLimit(Room room, PlayerId subject) => room.Match?.BoardFor(subject)?.ChoiceLimit ?? 0;

    /// <summary>One board to vote on, with the viewer's own votes and no one else's (IKI-21-R2, IKI-21-R7).</summary>
    private static VotingBoardDto BoardToVoteOn(Room room, PlayerId viewer, PlayerId subject, int number, int count, int votersDone, int votersExpected)
    {
        var match = room.Match!;
        var board = match.BoardOf(subject);
        string? Mine(VoteCategory category) => match.Votes.FirstOrDefault(v => v.Voter == viewer && v.Subject == subject && v.Category == category)?.Card;
        return new VotingBoardDto(
            subject.Value, board.Select(card => Hidden(room, card)).ToArray(), number, count, votersDone, votersExpected,
            new MyVotesDto(Mine(VoteCategory.Funniest), Mine(VoteCategory.Accurate)), board.Where(c => c.Author == viewer).Select(c => c.Id).ToArray());
    }

    /// <summary>Where every board is open together: how many players have given every vote they may, and how many have any to give.</summary>
    public static (int Done, int Expected) VotersTogether(Room room)
    {
        var voters = room.Match!.Players.Where(p => room.Match.BoardsOpenTo(p.Id).Count > 0).ToList();
        return (voters.Count(p => room.Match.HasUsedAllVotes(p.Id)), voters.Count);
    }

    /// <summary>
    /// The one board the viewer votes on now: in the Standard variant the board being shown, in Duo the viewer's own
    /// board, on which they give their stars (IKI-40-R8). Null in a large group, which has a gallery.
    /// </summary>
    public static VotingBoardDto? VotingBoard(Room room, PlayerId viewer)
    {
        var match = room.Match;
        if (room.Phase != Phase.Voting || match is null) return null;
        if (match.Variant == Variant.Duo)
        {
            if (!match.OpenBoards.Contains(viewer)) return null;
            var (done, expected) = VotersTogether(room);
            return BoardToVoteOn(room, viewer, viewer, 1, 1, done, expected);
        }
        if (match.VotingSubject is not { } subject) return null;
        var boardsWithCards = match.VotingOrder.Where(s => match.BoardOf(s).Count > 0).ToList();
        return BoardToVoteOn(room, viewer, subject, boardsWithCards.IndexOf(subject) + 1, boardsWithCards.Count, match.VotersDone(subject), match.ExpectedVoters(subject).Count);
    }

    /// <summary>Every board of a large group, to vote on together (IKI-40-R13). Null in the other variants.</summary>
    public static VotingBoardDto[]? Gallery(Room room, PlayerId viewer)
    {
        var match = room.Match;
        if (room.Phase != Phase.Voting || match?.Variant != Variant.LargeGroup) return null;
        var (done, expected) = VotersTogether(room);
        var open = match.OpenBoards;
        return open.Select((subject, index) => BoardToVoteOn(room, viewer, subject, index + 1, open.Count, done, expected)).ToArray();
    }

    public static VotesLeftDto? VotesLeft(Room room, PlayerId viewer) =>
        room.Phase == Phase.Voting && room.Match is { Variant: Variant.LargeGroup } match
            ? new VotesLeftDto(match.VotesLeft(viewer, VoteCategory.Funniest), match.VotesLeft(viewer, VoteCategory.Accurate))
            : null;

    /// <summary>The board of the player at a place in seat order, numbered among the boards that are shown (IKI-40-R19).</summary>
    public static RevealedBoardDto RevealedBoard(Room room, int index)
    {
        var match = room.Match!;
        var subject = match.Players[index].Id;
        var order = match.RevealOrder;
        return new RevealedBoardDto(
            subject.Value, match.BoardOf(subject).Select(c => Revealed(room, c)).ToArray(), Math.Max(1, order.ToList().IndexOf(subject) + 1), Math.Max(1, order.Count));
    }

    public static ScoresDto? Scores(Room room)
    {
        var match = room.Match;
        if (match?.Scoreboard is not { } board) return null;
        AwardDto[] Awards(IReadOnlyList<string> cards, VoteCategory category) => cards.Select(id => match.Cards.First(c => c.Id == id)).Select(card => new AwardDto(
            card.Id, card.Text.Value, room.Settings.ShowAuthors || AuthorsKnown(room) ? card.Author.Value : "", card.Subject.Value, match.VotesFor(card.Id, category))).ToArray();
        return new ScoresDto(
            board.Lines.Select(l => new ScoreRowDto(
                l.Player.Value, l.Rank, l.Rank == 1, l.Total, l.FromChoices, l.FromFunniest, l.FromAccurate, l.CardsWritten,
                l.CardsWritten == 0 ? 0 : Math.Round((double)l.Total / l.CardsWritten, 1))).ToArray(),
            new AwardsDto(Awards(board.FunniestCards, VoteCategory.Funniest), Awards(board.MostAccurateCards, VoteCategory.Accurate)));
    }

    public static RoomSnapshot SnapshotFor(Room room, PlayerId viewer, DateTimeOffset serverTime)
    {
        var match = room.Match;
        // The boards shown so far: all of them with the scores, and at the reveal those up to the one being shown.
        // A board that is passed over is never among them (IKI-40-R19).
        var upTo = match is null ? 0 : room.Phase == Phase.Scores ? match.Players.Count : room.Phase == Phase.Reveal ? match.RevealIndex + 1 : 0;
        var shown = Enumerable.Range(0, upTo).Where(index => !(match!.BoardFor(match.Players[index].Id)?.Skipped ?? false)).ToList();
        return new RoomSnapshot(
            room.Code.Value, room.Version, room.Phase.ToString(), room.Deadline, room.HostId.Value, viewer.Value, Settings(room.Settings),
            room.Players.Select(p => Summary(room, p)).ToArray(), Progress(room), SlotsOf(room, viewer),
            room.Phase >= Phase.Building ? HandOf(room, viewer) : [], ChoiceLimit(room, viewer),
            shown.Select(index => RevealedBoard(room, index)).Select(b => new BoardDto(b.SubjectId, b.Cards, true)).ToArray(),
            VotingBoard(room, viewer), room.Phase == Phase.Reveal && match is not null ? RevealedBoard(room, match.RevealIndex) : null, Scores(room), serverTime,
            match?.Variant.ToString(), Gallery(room, viewer), VotesLeft(room, viewer), room.RevealPaused, Rules(room.Rules), Introduction(room, viewer));
    }

    /// <summary>
    /// The messages for what happened in a room, in order. All of them carry the room's version after the change, so
    /// the events of one command share a version (IKI-16-R6).
    /// </summary>
    public static IReadOnlyList<Outgoing> Translate(Room room, IReadOnlyList<DomainEvent> events)
    {
        var version = room.Version;
        var messages = new List<Outgoing>();
        void ToRoom(string name, object payload) => messages.Add(new Outgoing(null, name, payload));
        void ToEach(string name, Func<PlayerId, object> payload)
        {
            foreach (var player in room.Players) messages.Add(new Outgoing(player.Id, name, payload(player.Id)));
        }
        void ProgressOf(PlayerId player) => ToRoom("ProgressChanged", new ProgressChangedEvent(version, Progress(room, player)));

        foreach (var happened in events)
        {
            switch (happened)
            {
                case PlayerSeated e when room.Player(e.Player) is { } seated:
                    ToRoom("PlayerJoined", new PlayerJoinedEvent(version, Summary(room, seated)));
                    break;
                case PlayerUnseated e:
                    ToRoom("PlayerLeft", new PlayerLeftEvent(version, e.Player.Value));
                    break;
                case PlayerConnectionChanged e when room.Player(e.Player) is { } changed:
                    ToRoom("PlayerConnectionChanged", new PlayerConnectionChangedEvent(version, Summary(room, changed)));
                    break;
                case HostChanged e:
                    ToRoom("HostChanged", new HostChangedEvent(version, e.Host.Value));
                    break;
                case SettingsChanged:
                    ToRoom("SettingsChanged", new SettingsChangedEvent(version, Settings(room.Settings)));
                    break;
                case PhaseAdvanced { Phase: Phase.Lobby }:
                    // A new match: everyone starts again from a fresh snapshot.
                    ToEach("RoomSnapshot", viewer => new RoomSnapshotEvent(version, SnapshotFor(room, viewer, room.LastActivity)));
                    break;
                case PhaseAdvanced e:
                    ToRoom("PhaseChanged", new PhaseChangedEvent(version, e.Phase.ToString(), e.Phase == room.Phase ? room.Deadline : null, room.Match?.Variant.ToString()));
                    if (e.Phase == Phase.Writing)
                    {
                        // Each author is sent their own slots and nobody else's (IKI-15-R6).
                        ToEach("SlotsAssigned", viewer => new SlotsAssignedEvent(version, SlotsOf(room, viewer)));
                        ToRoom("ProgressChanged", new ProgressChangedEvent(version, Progress(room)));
                        // Each author is sent the introductions of the players they write about, and of no one else (IKI-57-R11).
                        if (room.Settings.Introductions && room.Match is { } started)
                            foreach (var author in started.Players)
                                messages.Add(new Outgoing(author.Id, "IntroductionsShown", new IntroductionsShownEvent(version, SubjectAnswers(room, author.Id))));
                    }
                    break;
                case IntroductionQuestionsChosen or IntroductionAnswerSaved:
                    ToRoom("IntroductionChanged", new IntroductionChangedEvent(version, Questions(room), Answered(room)));
                    break;
                case HandsDealt:
                    ToEach("HandDealt", viewer => new HandDealtEvent(version, HandOf(room, viewer), ChoiceLimit(room, viewer)));
                    if (room.Phase == Phase.Building) ToRoom("ProgressChanged", new ProgressChangedEvent(version, Progress(room)));
                    break;
                case SlotSaved e: ProgressOf(e.Author); break;
                case PlayerReadyChanged e when room.Phase == Phase.Writing: ProgressOf(e.Player); break;
                case CardPlaced e: ProgressOf(e.Subject); break;
                case BoardSubmitted e when room.Phase == Phase.Building: ProgressOf(e.Subject); break;
                case VotingBoardAdvanced when room.Phase == Phase.Voting && room.Match?.Variant == Variant.LargeGroup:
                    // A large group votes on every board together: each player is sent their own gallery (IKI-40-R13).
                    ToEach("VotingGalleryShown", viewer => new VotingGalleryShownEvent(version, Gallery(room, viewer)!, VotesLeft(room, viewer)!, room.Deadline));
                    break;
                case VotingBoardAdvanced when room.Phase == Phase.Voting:
                    // In Duo each player is sent their own board; someone watching has none (IKI-40-R8).
                    foreach (var player in room.Players)
                        if (VotingBoard(room, player.Id) is { } board)
                            messages.Add(new Outgoing(player.Id, "VotingBoardShown", new VotingBoardShownEvent(version, board, room.Deadline)));
                    break;
                case VoteCast when room.Phase == Phase.Voting && room.Match?.VotingSubject is { } subject:
                    ToRoom("VoteProgressChanged", new VoteProgressChangedEvent(version, room.Match.VotersDone(subject)));
                    break;
                case VoteCast e when room.Phase == Phase.Voting && room.Match is { } together && together.Variant != Variant.Standard:
                    ToRoom("VoteProgressChanged", new VoteProgressChangedEvent(version, VotersTogether(room).Done));
                    // A fourth vote moves the earliest, so the voter is sent their gallery as it now stands.
                    if (together.Variant == Variant.LargeGroup)
                        messages.Add(new Outgoing(e.Voter, "VotingGalleryShown", new VotingGalleryShownEvent(version, Gallery(room, e.Voter)!, VotesLeft(room, e.Voter)!, room.Deadline)));
                    break;
                case BoardRevealed when room.Phase == Phase.Reveal:
                    ToRoom("BoardRevealed", new BoardRevealedEvent(version, RevealedBoard(room, room.Match!.RevealIndex), room.Deadline));
                    break;
                case RevealPauseChanged when room.Phase == Phase.Reveal:
                    ToRoom("RevealPauseChanged", new RevealPauseChangedEvent(version, room.RevealPaused, room.Deadline));
                    break;
                case CardRemoved e:
                    ToRoom("CardRemoved", new CardRemovedEvent(version, e.Card));
                    break;
                case MatchScored when Scores(room) is { } scores:
                    ToRoom("ScoresPublished", new ScoresPublishedEvent(version, scores));
                    break;
                case MatchEndedEarly:
                    // The boards were never revealed one by one, so everyone is sent the room whole (IKI-40-R22).
                    ToEach("RoomSnapshot", viewer => new RoomSnapshotEvent(version, SnapshotFor(room, viewer, room.LastActivity)));
                    break;
                case RoomClosed e:
                    ToRoom("RoomClosed", new RoomClosedEvent(version, e.Reason));
                    break;
            }
        }
        return messages;
    }
}
