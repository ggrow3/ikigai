using Ikigai.Domain.Identity;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Matches;

/// <summary>
/// A group of seated players and their settings, identified by a room code, and the match they are playing. It is
/// the aggregate root of the Match context and the only place a match changes (IKI-34-R4). Each method checks who
/// is asking, then the phase, then the rules, in the order the contract gives (IKI-16). When it refuses, nothing
/// has changed and it says why (IKI-34-R7). When it accepts, the version rises by one and what happened is
/// recorded as domain events (IKI-16-R6, IKI-34-R6).
/// </summary>
public sealed class Room
{
    public const int MaxSeats = 16;

    /// <summary>The fewest and the most players this slice can start a match with: the Standard variant (IKI-40, slice 8 adds the others).</summary>
    public const int MinToStart = 3;
    public const int MaxToStart = 8;

    private readonly List<SeatedPlayer> _players = [];
    private readonly List<DomainEvent> _events = [];
    private int _nextSeat;

    private Room(RoomCode code, PlayerId host, DateTimeOffset now)
    {
        Code = code;
        HostId = host;
        LastActivity = now;
    }

    public RoomCode Code { get; }
    public int Version { get; private set; } = 1;
    public Phase Phase { get; private set; } = Phase.Lobby;

    /// <summary>When the phase ends, or null where the phase has no timer.</summary>
    public DateTimeOffset? Deadline { get; private set; }
    public PlayerId HostId { get; private set; }
    public MatchSettings Settings { get; private set; } = MatchSettings.Default;

    /// <summary>The seated players, in seat order.</summary>
    public IReadOnlyList<SeatedPlayer> Players => _players;
    public Match? Match { get; private set; }
    public bool IsClosed { get; private set; }
    public DateTimeOffset LastActivity { get; private set; }

    /// <summary>Creates a room and seats its creator as host (IKI-17-R1).</summary>
    public static Room Create(RoomCode code, PlayerId host, DisplayName name, DateTimeOffset now)
    {
        var room = new Room(code, host, now);
        room._players.Add(new SeatedPlayer(host, name, room._nextSeat++, spectator: false));
        return room;
    }

    /// <summary>What has happened since this was last asked. The caller publishes it.</summary>
    public IReadOnlyList<DomainEvent> TakeEvents()
    {
        var taken = _events.ToList();
        _events.Clear();
        return taken;
    }

    public SeatedPlayer? Player(PlayerId id) => _players.FirstOrDefault(p => p.Id == id);

    /// <summary>
    /// Seats a player. Once a match has started they are seated as a spectator (IKI-40-R17). Seating someone who is
    /// already seated changes nothing.
    /// </summary>
    public RuleViolation? Seat(PlayerId player, DisplayName name, DateTimeOffset now)
    {
        if (IsClosed) return Refuse(ErrorCode.RoomNotFound);
        if (Player(player) is not null) return null;
        if (_players.Any(p => p.Name.SameAs(name))) return Refuse(ErrorCode.NameTaken);
        if (_players.Count >= MaxSeats) return Refuse(ErrorCode.RoomFull);
        _players.Add(new SeatedPlayer(player, name, _nextSeat++, spectator: Phase != Phase.Lobby));
        return Accept(now, new PlayerSeated(player));
    }

    /// <summary>
    /// A player gives up their seat. In the middle of a match they stay on the list as not connected, so that the
    /// match can go on and they can come back. The host's role moves on, and an empty room closes.
    /// </summary>
    public RuleViolation? Leave(PlayerId player, DateTimeOffset now)
    {
        var leaving = Player(player);
        if (IsClosed || leaving is null) return Refuse(ErrorCode.RoomNotFound);
        if (Match is not null && Match.IsPlaying(player) && Phase != Phase.Scores)
        {
            leaving.Connected = false;
            _events.Add(new PlayerConnectionChanged(player));
        }
        else
        {
            _players.Remove(leaving);
            _events.Add(new PlayerUnseated(player));
        }
        if (_players.Count == 0 || _players.All(p => !p.Connected)) Close("Everyone has left the room.");
        else if (player == HostId) PassHostOn();
        return Accept(now);
    }

    /// <summary>The host removes a player from the lobby (IKI-18-R6).</summary>
    public RuleViolation? RemovePlayer(PlayerId by, PlayerId target, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Lobby || target == by) return Refuse(ErrorCode.WrongPhase);
        var removed = Player(target);
        if (removed is null) return Refuse(ErrorCode.WrongPhase);
        _players.Remove(removed);
        return Accept(now, new PlayerUnseated(target));
    }

    /// <summary>The host changes the settings of the next match, within their limits (IKI-14-R8, IKI-18-R3).</summary>
    public RuleViolation? ChangeSettings(PlayerId by, MatchSettings settings, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Lobby || !settings.IsWithinLimits) return Refuse(ErrorCode.WrongPhase);
        Settings = settings;
        return Accept(now, new SettingsChanged());
    }

    /// <summary>The host starts the match: the connected players are fixed, slots are assigned and Writing begins (IKI-18-R5).</summary>
    public RuleViolation? StartMatch(PlayerId by, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Lobby) return Refuse(ErrorCode.WrongPhase);
        var playing = _players.Where(p => p.Connected && !p.Spectator).ToList();
        if (playing.Count < MinToStart) return Refuse(ErrorCode.TooFewPlayers);
        if (playing.Count > MaxToStart) return Refuse(ErrorCode.RoomFull);
        foreach (var player in _players) player.Ready = false;
        Match = new Match(playing, SlotAllocator.VariantFor(playing.Count)!.Value);
        Phase = Phase.Writing;
        Deadline = now.AddSeconds(Settings.WritingSeconds);
        return Accept(now, new MatchStarted(), new PhaseAdvanced(Phase.Writing));
    }

    /// <summary>An author saves what they have written in one of their slots (IKI-19-R4).</summary>
    public RuleViolation? SaveSlot(PlayerId author, string slotId, string text, DateTimeOffset now)
    {
        if (Phase != Phase.Writing) return Refuse(ErrorCode.WrongPhase);
        return Match!.SaveSlot(author, slotId, text) ?? Accept(now, new SlotSaved(author));
    }

    /// <summary>
    /// An author says whether they have finished writing. They may still edit (IKI-19-R7). When every connected
    /// player is ready, Building starts at once (IKI-14-R5).
    /// </summary>
    public RuleViolation? SetReady(PlayerId player, bool ready, IRandomSource random, DateTimeOffset now)
    {
        if (Phase != Phase.Writing || !Match!.IsPlaying(player)) return Refuse(ErrorCode.WrongPhase);
        Player(player)!.Ready = ready;
        _events.Add(new PlayerReadyChanged(player));
        MoveOnIfNobodyIsWaitedFor(random, now);
        return Accept(now);
    }

    /// <summary>A subject places a card of their hand in circles; no circles means the card is not chosen (IKI-20-R3).</summary>
    public RuleViolation? PlaceCard(PlayerId subject, string cardId, IReadOnlyCollection<Circle> circles, DateTimeOffset now)
    {
        if (Phase != Phase.Building) return Refuse(ErrorCode.WrongPhase);
        return Match!.PlaceCard(subject, cardId, circles) ?? Accept(now, new CardPlaced(subject));
    }

    /// <summary>A subject locks their board. When every connected player has, Voting starts at once (IKI-20-R7, IKI-14-R5).</summary>
    public RuleViolation? SubmitBoard(PlayerId subject, DateTimeOffset now)
    {
        if (Phase != Phase.Building) return Refuse(ErrorCode.WrongPhase);
        var refused = Match!.SubmitBoard(subject);
        if (refused is not null) return refused;
        _events.Add(new BoardSubmitted(subject));
        MoveOnIfNobodyIsWaitedFor(null, now);
        return Accept(now);
    }

    /// <summary>
    /// A player votes for a card on the board being shown; a later vote in the same category replaces the earlier
    /// one (IKI-21-R4). When every expected vote is in, the next board is shown at once (IKI-21-R8).
    /// </summary>
    public RuleViolation? CastVote(PlayerId voter, PlayerId subject, VoteCategory category, string cardId, DateTimeOffset now)
    {
        if (Phase != Phase.Voting || !Match!.IsPlaying(voter)) return Refuse(ErrorCode.WrongPhase);
        var refused = Match.CastVote(voter, subject, category, cardId);
        if (refused is not null) return refused;
        _events.Add(new VoteCast(voter));
        MoveOnIfNobodyIsWaitedFor(null, now);
        return Accept(now);
    }

    /// <summary>The host reveals the next board, or the scores after the last (IKI-23-R3).</summary>
    public RuleViolation? NextReveal(PlayerId by, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Reveal) return Refuse(ErrorCode.WrongPhase);
        if (Match!.NextRevealBoard()) return Accept(now, new BoardRevealed());
        Match.Score();
        Phase = Phase.Scores;
        Deadline = null;
        return Accept(now, new PhaseAdvanced(Phase.Scores), new MatchScored());
    }

    /// <summary>The host removes a card during Voting or Reveal: it is hidden from everyone and scores nothing (IKI-25-R8).</summary>
    public RuleViolation? RemoveCard(PlayerId by, string cardId, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase is not (Phase.Voting or Phase.Reveal)) return Refuse(ErrorCode.WrongPhase);
        return Match!.RemoveCard(cardId) ?? Accept(now, new CardRemoved(cardId));
    }

    /// <summary>The host returns everyone to the lobby for a new match. Spectators become players (IKI-14-R9, IKI-40-R17).</summary>
    public RuleViolation? PlayAgain(PlayerId by, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Scores) return Refuse(ErrorCode.WrongPhase);
        Match = null;
        Phase = Phase.Lobby;
        Deadline = null;
        foreach (var player in _players) (player.Ready, player.Spectator) = (false, false);
        return Accept(now, new PhaseAdvanced(Phase.Lobby));
    }

    /// <summary>
    /// Moves on when the phase's time has run out, with whatever each player has done so far (IKI-14-R6). True if the
    /// room changed.
    /// </summary>
    public bool AdvanceIfDue(IRandomSource random, DateTimeOffset now)
    {
        if (IsClosed || Deadline is null || now < Deadline) return false;
        switch (Phase)
        {
            case Phase.Writing: BeginBuilding(random, now); break;
            case Phase.Building: BeginVoting(now); break;
            case Phase.Voting: ShowNextBoard(now); break;
            default: return false;
        }
        Accept(now);
        return true;
    }

    /// <summary>
    /// Records that a player's connection came or went. A phase does not wait for a player who is not connected
    /// (IKI-14-R5). True if the room changed.
    /// </summary>
    public bool MarkConnection(PlayerId player, bool connected, IRandomSource random, DateTimeOffset now)
    {
        var seated = Player(player);
        if (IsClosed || seated is null || seated.Connected == connected) return false;
        seated.Connected = connected;
        _events.Add(new PlayerConnectionChanged(player));
        if (!connected) MoveOnIfNobodyIsWaitedFor(random, now);
        Accept(now);
        return true;
    }

    private void MoveOnIfNobodyIsWaitedFor(IRandomSource? random, DateTimeOffset now)
    {
        if (Match is null) return;
        var waitedFor = Match.Players.Where(p => p.Connected).ToList();
        if (waitedFor.Count == 0) return;
        switch (Phase)
        {
            case Phase.Writing when random is not null && waitedFor.All(p => p.Ready):
                BeginBuilding(random, now);
                break;
            case Phase.Building when waitedFor.All(p => Match.BoardFor(p.Id)?.Submitted ?? true):
                BeginVoting(now);
                break;
            case Phase.Voting when Match.VotingSubject is { } subject:
                var expected = Match.ExpectedVoters(subject).Where(voter => Player(voter)?.Connected ?? false).ToList();
                if (expected.All(voter => Match.HasVotedFully(voter, subject))) ShowNextBoard(now);
                break;
        }
    }

    private void BeginBuilding(IRandomSource random, DateTimeOffset now)
    {
        Match!.DealHands(random, Settings.ChoicePercent);
        foreach (var player in _players) player.Ready = false;
        Phase = Phase.Building;
        Deadline = now.AddSeconds(Settings.BuildingSeconds);
        _events.Add(new PhaseAdvanced(Phase.Building));
        _events.Add(new HandsDealt());
        // If nobody has a card to choose, there is nothing to build.
        if (Match.Boards.All(b => b.Submitted)) BeginVoting(now);
    }

    private void BeginVoting(DateTimeOffset now)
    {
        Match!.LockBoards();
        if (!Match.NextVotingBoard())
        {
            BeginReveal();
            return;
        }
        Phase = Phase.Voting;
        Deadline = now.AddSeconds(Settings.VotingSeconds);
        _events.Add(new PhaseAdvanced(Phase.Voting));
        _events.Add(new VotingBoardAdvanced());
    }

    private void ShowNextBoard(DateTimeOffset now)
    {
        if (!Match!.NextVotingBoard())
        {
            BeginReveal();
            return;
        }
        Deadline = now.AddSeconds(Settings.VotingSeconds);
        _events.Add(new VotingBoardAdvanced());
    }

    private void BeginReveal()
    {
        Match!.StartReveal();
        Phase = Phase.Reveal;
        Deadline = null;
        _events.Add(new PhaseAdvanced(Phase.Reveal));
        _events.Add(new BoardRevealed());
    }

    /// <summary>The longest-seated connected player becomes host (IKI-18-R7).</summary>
    private void PassHostOn()
    {
        var next = _players.Where(p => p.Connected).OrderBy(p => p.Seat).FirstOrDefault();
        if (next is null) return;
        HostId = next.Id;
        _events.Add(new HostChanged(next.Id));
    }

    private void Close(string reason)
    {
        IsClosed = true;
        Deadline = null;
        _events.Add(new RoomClosed(reason));
    }

    private static RuleViolation Refuse(ErrorCode code) => new(code);

    private RuleViolation? Accept(DateTimeOffset now, params DomainEvent[] happened)
    {
        _events.AddRange(happened);
        Version++;
        LastActivity = now;
        return null;
    }
}
