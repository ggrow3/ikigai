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
        new(settings.WritingSeconds / 60, settings.BuildingSeconds / 60, settings.VotingSeconds, settings.ChoicePercent, settings.ShowAuthors);

    public static MatchSettings Settings(SettingsDto settings) =>
        new(settings.WritingMinutes * 60, settings.BuildingMinutes * 60, settings.VotingSeconds, settings.ChoicePercent, settings.ShowAuthors);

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
        room.Match?.Slots.Where(s => s.Author == author).Select(s => new SlotDto(s.Id, s.Subject.Value, Name(s.Circle), s.Text)).ToArray() ?? [];

    private static string[] Circles(MatchCard card) => card.Circles?.Circles.Select(Name).ToArray() ?? [];

    /// <summary>A card with no author on it.</summary>
    private static CardDto Hidden(MatchCard card) => new(card.Id, card.Text.Value, Name(card.SuggestedCircle), Circles(card), "");

    private static RevealedCardDto Revealed(Room room, MatchCard card) => new(
        card.Id, card.Text.Value, Name(card.SuggestedCircle), Circles(card), room.Settings.ShowAuthors ? card.Author.Value : "",
        room.Match!.VotesFor(card.Id, VoteCategory.Funniest), room.Match.VotesFor(card.Id, VoteCategory.Accurate));

    public static CardDto[] HandOf(Room room, PlayerId subject) => room.Match?.HandOf(subject).Select(Hidden).ToArray() ?? [];

    public static int ChoiceLimit(Room room, PlayerId subject) => room.Match?.BoardFor(subject)?.ChoiceLimit ?? 0;

    /// <summary>The board being voted on, with the viewer's own votes and no one else's (IKI-21-R2, IKI-21-R7).</summary>
    public static VotingBoardDto? VotingBoard(Room room, PlayerId viewer)
    {
        var match = room.Match;
        if (room.Phase != Phase.Voting || match?.VotingSubject is not { } subject) return null;
        var board = match.BoardOf(subject);
        string? Mine(VoteCategory category) => match.Votes.FirstOrDefault(v => v.Voter == viewer && v.Subject == subject && v.Category == category)?.Card;
        var boardsWithCards = match.VotingOrder.Where(s => match.BoardOf(s).Count > 0).ToList();
        return new VotingBoardDto(
            subject.Value, board.Select(Hidden).ToArray(), boardsWithCards.IndexOf(subject) + 1, boardsWithCards.Count, match.VotersDone(subject),
            match.ExpectedVoters(subject).Count, new MyVotesDto(Mine(VoteCategory.Funniest), Mine(VoteCategory.Accurate)),
            board.Where(c => c.Author == viewer).Select(c => c.Id).ToArray());
    }

    public static RevealedBoardDto RevealedBoard(Room room, int index)
    {
        var match = room.Match!;
        var subject = match.Players[index].Id;
        return new RevealedBoardDto(subject.Value, match.BoardOf(subject).Select(c => Revealed(room, c)).ToArray(), index + 1, match.Players.Count);
    }

    public static ScoresDto? Scores(Room room)
    {
        var match = room.Match;
        if (match?.Scoreboard is not { } board) return null;
        AwardDto[] Awards(IReadOnlyList<string> cards, VoteCategory category) => cards.Select(id => match.Cards.First(c => c.Id == id)).Select(card => new AwardDto(
            card.Id, card.Text.Value, room.Settings.ShowAuthors ? card.Author.Value : "", card.Subject.Value, match.VotesFor(card.Id, category))).ToArray();
        return new ScoresDto(
            board.Lines.Select(l => new ScoreRowDto(l.Player.Value, l.Rank, l.Rank == 1, l.Total, l.FromChoices, l.FromFunniest, l.FromAccurate)).ToArray(),
            new AwardsDto(Awards(board.FunniestCards, VoteCategory.Funniest), Awards(board.MostAccurateCards, VoteCategory.Accurate)));
    }

    public static RoomSnapshot SnapshotFor(Room room, PlayerId viewer, DateTimeOffset serverTime)
    {
        var match = room.Match;
        var shown = match is null ? 0 : room.Phase == Phase.Scores ? match.Players.Count : room.Phase == Phase.Reveal ? match.RevealIndex + 1 : 0;
        return new RoomSnapshot(
            room.Code.Value, room.Version, room.Phase.ToString(), room.Deadline, room.HostId.Value, viewer.Value, Settings(room.Settings),
            room.Players.Select(p => Summary(room, p)).ToArray(), Progress(room), SlotsOf(room, viewer),
            room.Phase >= Phase.Building ? HandOf(room, viewer) : [], ChoiceLimit(room, viewer),
            Enumerable.Range(0, shown).Select(index => RevealedBoard(room, index)).Select(b => new BoardDto(b.SubjectId, b.Cards, true)).ToArray(),
            VotingBoard(room, viewer), room.Phase == Phase.Reveal && match is not null ? RevealedBoard(room, match.RevealIndex) : null, Scores(room), serverTime);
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
                    ToRoom("PhaseChanged", new PhaseChangedEvent(version, e.Phase.ToString(), e.Phase == room.Phase ? room.Deadline : null));
                    if (e.Phase == Phase.Writing)
                    {
                        // Each author is sent their own slots and nobody else's (IKI-15-R6).
                        ToEach("SlotsAssigned", viewer => new SlotsAssignedEvent(version, SlotsOf(room, viewer)));
                        ToRoom("ProgressChanged", new ProgressChangedEvent(version, Progress(room)));
                    }
                    break;
                case HandsDealt:
                    ToEach("HandDealt", viewer => new HandDealtEvent(version, HandOf(room, viewer), ChoiceLimit(room, viewer)));
                    if (room.Phase == Phase.Building) ToRoom("ProgressChanged", new ProgressChangedEvent(version, Progress(room)));
                    break;
                case SlotSaved e: ProgressOf(e.Author); break;
                case PlayerReadyChanged e when room.Phase == Phase.Writing: ProgressOf(e.Player); break;
                case CardPlaced e: ProgressOf(e.Subject); break;
                case BoardSubmitted e when room.Phase == Phase.Building: ProgressOf(e.Subject); break;
                case VotingBoardAdvanced when room.Phase == Phase.Voting:
                    ToEach("VotingBoardShown", viewer => new VotingBoardShownEvent(version, VotingBoard(room, viewer)!, room.Deadline));
                    break;
                case VoteCast when room.Phase == Phase.Voting && room.Match?.VotingSubject is { } subject:
                    ToRoom("VoteProgressChanged", new VoteProgressChangedEvent(version, room.Match.VotersDone(subject)));
                    break;
                case BoardRevealed when room.Phase == Phase.Reveal:
                    ToRoom("BoardRevealed", new BoardRevealedEvent(version, RevealedBoard(room, room.Match!.RevealIndex)));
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
