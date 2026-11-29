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

    /// <summary>How long a dropped player keeps their seat in the lobby (IKI-24-R7).</summary>
    public static readonly TimeSpan LobbyGrace = TimeSpan.FromSeconds(60);

    /// <summary>How long a dropped host keeps the host's role (IKI-18-R7).</summary>
    public static readonly TimeSpan HostGrace = TimeSpan.FromSeconds(60);

    /// <summary>How long a match goes on with fewer than 2 players connected (IKI-24-R9).</summary>
    public static readonly TimeSpan AloneGrace = TimeSpan.FromMinutes(2);

    private readonly List<SeatedPlayer> _players = [];
    private readonly List<DomainEvent> _events = [];
    private readonly IRuleSets _ruleSets;
    private readonly List<IntroductionQuestion> _questions = [];
    private readonly Dictionary<PlayerId, Dictionary<string, string>> _answers = [];
    private int _nextSeat;

    private Room(RoomCode code, PlayerId host, DateTimeOffset now, IRuleSets? ruleSets)
    {
        Code = code;
        HostId = host;
        LastActivity = now;
        _ruleSets = ruleSets ?? ShippedRules.All;
        Settings = _ruleSets.Current.DefaultSettings;
    }

    /// <summary>
    /// The rule set in use: the one the match was started under, or with no match the one the next match will be
    /// started under (IKI-50-R6). A rule set published while a match goes on does not change that match (IKI-50-R7).
    /// </summary>
    public IRuleSet Rules => Match?.Rules ?? _ruleSets.Current;

    public RoomCode Code { get; }
    public int Version { get; private set; } = 1;
    public Phase Phase { get; private set; } = Phase.Lobby;

    /// <summary>When the phase ends, or null where the phase has no timer.</summary>
    public DateTimeOffset? Deadline { get; private set; }
    public PlayerId HostId { get; private set; }
    public MatchSettings Settings { get; private set; }

    /// <summary>The seated players, in seat order.</summary>
    public IReadOnlyList<SeatedPlayer> Players => _players;
    public Match? Match { get; private set; }
    public bool IsClosed { get; private set; }
    public DateTimeOffset LastActivity { get; private set; }

    /// <summary>The host has paused the reveal of a large group, so that it does not move on by itself (IKI-40-R16).</summary>
    public bool RevealPaused { get; private set; }

    /// <summary>Since when fewer than 2 of the match's players have been connected, or null (IKI-24-R9).</summary>
    public DateTimeOffset? ShortSince { get; private set; }

    /// <summary>
    /// When the room next needs looking at without anyone asking: the earliest of its phase timer and its grace
    /// periods, or null when there is none (IKI-24-R1). AdvanceIfDue is what looks.
    /// </summary>
    public DateTimeOffset? NextDue
    {
        get
        {
            if (IsClosed) return null;
            var times = new List<DateTimeOffset>();
            if (Deadline is { } deadline) times.Add(deadline);
            if (Phase == Phase.Lobby) times.AddRange(_players.Where(p => p.DisconnectedAt is not null).Select(p => p.DisconnectedAt!.Value + LobbyGrace));
            else if (Player(HostId)?.DisconnectedAt is { } hostWent && NextHost() is not null) times.Add(hostWent + HostGrace);
            if (ShortSince is { } since) times.Add(since + AloneGrace);
            return times.Count == 0 ? null : times.Min();
        }
    }

    /// <summary>
    /// Reads a room back from what was written down (IKI-34-R8). A match goes on under the rule set it was started
    /// under, which is looked up in the rule sets given (IKI-50-R7).
    /// </summary>
    public static Room Restore(RoomState state, IRuleSets? ruleSets = null)
    {
        if (!RoomCode.TryCreate(state.Code, out var code)) throw new ArgumentException("That is not a room code.", nameof(state));
        var room = new Room(code, new PlayerId(state.HostId), state.LastActivity, ruleSets)
        {
            Version = state.Version, Phase = state.Phase, Deadline = state.Deadline, Settings = state.Settings, ShortSince = state.ShortSince,
            _nextSeat = state.NextSeat, RevealPaused = state.RevealPaused,
        };
        room._players.AddRange(state.Players.Select(PlayerFrom));
        if (state.Match is not null)
        {
            var (id, version) = (state.RuleSetId ?? ShippedRules.StandardId, state.RuleSetVersion < 1 ? 1 : state.RuleSetVersion);
            var rules = room._ruleSets.Find(id, version)
                ?? throw new RuleSetInvalidException($"Room {code} is in a match under rule set {id} version {version}, which this server does not have.");
            room.Match = new Match(state.Match, room.Player, rules);
        }
        if (state.Introduction is { } introduction)
        {
            room._questions.AddRange(introduction.Questions.Select(Matches.IntroductionQuestions.Find).OfType<IntroductionQuestion>());
            foreach (var answer in introduction.Answers) room.AnswersOf(new PlayerId(answer.Player))[answer.Question] = answer.Text;
        }
        return room;
    }

    /// <summary>The room written down whole, so that a store can keep it (IKI-34-R8).</summary>
    public RoomState ToState() => new(
        Code.Value, Version, Phase, Deadline, HostId.Value, Settings, _players.Select(StateOf).ToList(), _nextSeat, Match?.ToState(), LastActivity, ShortSince, RevealPaused,
        Match?.Rules.Id, Match?.Rules.Version ?? 0,
        _questions.Count == 0 ? null : new IntroductionState(
            _questions.Select(q => q.Id).ToList(),
            _answers.SelectMany(of => of.Value.Select(answer => new IntroductionAnswerState(of.Key.Value, answer.Key, answer.Value))).ToList()));

    /// <summary>The questions this room asks every player, or none while it has never had Introductions on (IKI-57-R2, IKI-57-R3).</summary>
    public IReadOnlyList<IntroductionQuestion> IntroductionQuestions => _questions;

    /// <summary>A player's answer to one of the room's questions, or null.</summary>
    public string? IntroductionAnswer(PlayerId player, string questionId) =>
        _answers.TryGetValue(player, out var given) && given.TryGetValue(questionId, out var text) ? text : null;

    /// <summary>How many of the room's questions a player has answered (IKI-57-R8).</summary>
    public int IntroductionAnswered(PlayerId player) => _answers.TryGetValue(player, out var given) ? given.Count : 0;

    /// <summary>
    /// The answers an author may read: those of the subjects of their own writing slots, and of no one else. Nobody
    /// may read any in the lobby, with Introductions off, or without playing in the match (IKI-57-R11, IKI-57-R14,
    /// IKI-57-R17).
    /// </summary>
    public IReadOnlyList<IntroductionAnswer> IntroductionsFor(PlayerId author)
    {
        if (!Settings.Introductions || Match is null || Phase == Phase.Lobby || !Match.IsPlaying(author)) return [];
        var subjects = Match.Slots.Where(slot => slot.Author == author).Select(slot => slot.Subject).Distinct().ToList();
        return subjects.SelectMany(subject => _questions
            .Where(question => IntroductionAnswer(subject, question.Id) is not null)
            .Select(question => new IntroductionAnswer(subject, question.Id, IntroductionAnswer(subject, question.Id)!))).ToList();
    }

    private Dictionary<string, string> AnswersOf(PlayerId player)
    {
        if (!_answers.TryGetValue(player, out var given)) _answers[player] = given = [];
        return given;
    }

    internal static PlayerState StateOf(SeatedPlayer p) => new(p.Id.Value, p.Name.Value, p.Seat, p.Connected, p.Ready, p.Spectator, p.DisconnectedAt);

    internal static SeatedPlayer PlayerFrom(PlayerState state)
    {
        if (!DisplayName.TryCreate(state.Name, out var name)) throw new ArgumentException("That is not a display name.", nameof(state));
        return new SeatedPlayer(new PlayerId(state.Id), name, state.Seat, state.Spectator) { Connected = state.Connected, Ready = state.Ready, DisconnectedAt = state.DisconnectedAt };
    }

    /// <summary>Creates a room and seats its creator as host (IKI-17-R1).</summary>
    public static Room Create(RoomCode code, PlayerId host, DisplayName name, DateTimeOffset now, IRuleSets? ruleSets = null)
    {
        var room = new Room(code, host, now, ruleSets);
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
        // Someone unseated for being away finds their answers again, and the room is told their count (IKI-57).
        return IntroductionAnswered(player) > 0 ? Accept(now, new PlayerSeated(player), new IntroductionAnswerSaved(player)) : Accept(now, new PlayerSeated(player));
    }

    /// <summary>
    /// A player gives up their seat. In the middle of a match they stay on the list as not connected, so that the
    /// match can go on and they can come back. The host's role moves on, and an empty room closes.
    /// </summary>
    public RuleViolation? Leave(PlayerId player, DateTimeOffset now)
    {
        var leaving = Player(player);
        if (IsClosed || leaving is null) return Refuse(ErrorCode.RoomNotFound);
        // What they said of themselves goes with them (IKI-57-R15).
        _answers.Remove(player);
        if (Match is not null && Match.IsPlaying(player) && Phase != Phase.Scores)
        {
            leaving.Connected = false;
            leaving.DisconnectedAt = now;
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
        _answers.Remove(target);
        return Accept(now, new PlayerUnseated(target));
    }

    /// <summary>
    /// The host changes the settings of the next match, within their limits (IKI-14-R8, IKI-18-R3). The first time
    /// Introductions is turned on, the room's questions are chosen, and they stay (IKI-57-R2).
    /// </summary>
    public RuleViolation? ChangeSettings(PlayerId by, MatchSettings settings, DateTimeOffset now, IRandomSource? random = null)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Lobby || !Rules.Allows(settings)) return Refuse(ErrorCode.WrongPhase);
        Settings = settings;
        if (!settings.Introductions || _questions.Count > 0) return Accept(now, new SettingsChanged());
        _questions.AddRange(Matches.IntroductionQuestions.Choose(random));
        return Accept(now, new SettingsChanged(), new IntroductionQuestionsChosen());
    }

    /// <summary>
    /// A player answers one of the room's introduction questions in the lobby, or with an empty answer takes theirs
    /// back (IKI-57-R5 to IKI-57-R7, IKI-57-R9, IKI-57-R10).
    /// </summary>
    public RuleViolation? SaveIntroduction(PlayerId player, string questionId, string text, DateTimeOffset now)
    {
        if (IsClosed || Player(player) is null) return Refuse(ErrorCode.RoomNotFound);
        if (Phase != Phase.Lobby) return Refuse(ErrorCode.WrongPhase);
        if (!Settings.Introductions) return Refuse(ErrorCode.IntroductionsOff);
        if (_questions.All(question => question.Id != questionId)) return Refuse(ErrorCode.TextInvalid);
        var cleaned = CardText.Clean(text);
        if (cleaned.Length > Matches.IntroductionQuestions.MaxAnswerLength) return Refuse(ErrorCode.TextInvalid);
        if (cleaned.Length > 0) AnswersOf(player)[questionId] = cleaned;
        else if (_answers.TryGetValue(player, out var given) && given.Remove(questionId) && given.Count == 0) _answers.Remove(player);
        return Accept(now, new IntroductionAnswerSaved(player));
    }

    /// <summary>
    /// The host starts the match: the connected players are fixed, the variant follows their number, slots are
    /// assigned and Writing begins (IKI-18-R5, IKI-40-R1). In a large group the random source decides who sits next
    /// to whom for writing; with none given, the seats do (IKI-40-R11).
    /// </summary>
    public RuleViolation? StartMatch(PlayerId by, DateTimeOffset now, IRandomSource? random = null)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Lobby) return Refuse(ErrorCode.WrongPhase);
        // The rule set is fixed here for the whole match (IKI-50-R6).
        var rules = _ruleSets.Current;
        var playing = _players.Where(p => p.Connected && !p.Spectator).ToList();
        if (playing.Count < rules.MinPlayers) return Refuse(ErrorCode.TooFewPlayers);
        if (playing.Count > rules.MaxPlayers) return Refuse(ErrorCode.RoomFull);
        foreach (var player in _players) player.Ready = false;
        // Settings made under an earlier rule set that the new one does not allow go back to where the new one starts.
        if (!rules.Allows(Settings))
        {
            Settings = rules.DefaultSettings with { Introductions = Settings.Introductions, AntiIkigai = Settings.AntiIkigai };
            _events.Add(new SettingsChanged());
        }
        var variant = rules.RowFor(playing.Count)!.Variant;
        List<PlayerId>? ring = null;
        if (variant == Variant.LargeGroup && random is not null)
        {
            ring = playing.OrderBy(p => p.Seat).Select(p => p.Id).ToList();
            for (var i = ring.Count - 1; i > 0; i--)
            {
                var j = Math.Min(i, (int)(random.Next() * (i + 1)));
                (ring[i], ring[j]) = (ring[j], ring[i]);
            }
        }
        Match = new Match(playing, variant, rules, ring, Settings.AntiIkigai);
        RevealPaused = false;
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

    /// <summary>The host reveals the next board, or the scores after the last (IKI-23-R3). In a large group this skips ahead (IKI-40-R16).</summary>
    public RuleViolation? NextReveal(PlayerId by, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Reveal) return Refuse(ErrorCode.WrongPhase);
        ShowNextReveal(now);
        return Accept(now);
    }

    /// <summary>The host of a large group pauses the reveal, or lets it carry on (IKI-40-R16).</summary>
    public RuleViolation? PauseReveal(PlayerId by, bool paused, DateTimeOffset now)
    {
        if (by != HostId) return Refuse(ErrorCode.NotHost);
        if (Phase != Phase.Reveal || Match!.Variant != Variant.LargeGroup) return Refuse(ErrorCode.WrongPhase);
        RevealPaused = paused;
        Deadline = RevealDeadline(now);
        return Accept(now, new RevealPauseChanged());
    }

    /// <summary>When the board being revealed gives way to the next by itself: only in a large group, and not while paused.</summary>
    private DateTimeOffset? RevealDeadline(DateTimeOffset now) =>
        Match!.Variant == Variant.LargeGroup && !RevealPaused ? now + Match.Rules.RevealTimePerBoard : null;

    private void ShowNextReveal(DateTimeOffset now)
    {
        if (Match!.NextRevealBoard())
        {
            Deadline = RevealDeadline(now);
            _events.Add(new BoardRevealed());
            return;
        }
        Match.Score();
        Phase = Phase.Scores;
        Deadline = null;
        _events.Add(new PhaseAdvanced(Phase.Scores));
        _events.Add(new MatchScored());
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
    /// Does what has fallen due. A phase whose time has run out moves on with whatever each player has done so far
    /// (IKI-14-R6). In the lobby a player gone for more than 60 seconds is unseated (IKI-24-R7). A host gone beyond
    /// the grace period hands the role on (IKI-18-R7). A match with fewer than 2 players connected for more than 2
    /// minutes ends with its scores (IKI-24-R9, IKI-40-R22). True if the room changed.
    /// </summary>
    public bool AdvanceIfDue(IRandomSource random, DateTimeOffset now)
    {
        if (IsClosed) return false;
        var changed = false;
        if (Deadline is not null && now >= Deadline)
        {
            switch (Phase)
            {
                case Phase.Writing: BeginBuilding(random, now); changed = true; break;
                case Phase.Building: BeginVoting(now); changed = true; break;
                case Phase.Voting: ShowNextBoard(now); changed = true; break;
                case Phase.Reveal: ShowNextReveal(now); changed = true; break;
            }
        }
        if (Phase == Phase.Lobby)
        {
            foreach (var gone in _players.Where(p => p.DisconnectedAt is { } went && now - went > LobbyGrace).ToList())
            {
                _players.Remove(gone);
                _events.Add(new PlayerUnseated(gone.Id));
                changed = true;
            }
            if (_players.Count == 0) Close("Everyone has left the room.");
            else if (Player(HostId) is null) PassHostOn();
        }
        else if (Player(HostId)?.DisconnectedAt is { } hostWent && now - hostWent > HostGrace && NextHost() is not null)
        {
            PassHostOn();
            changed = true;
        }
        if (ShortSince is { } since && now - since > AloneGrace)
        {
            EndEarly();
            changed = true;
        }
        if (changed) Accept(now);
        return changed;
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
        seated.DisconnectedAt = connected ? null : now;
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
            // With every board open together, nobody is waited for once each connected player has given every vote they may.
            case Phase.Voting when Match.Variant != Variant.Standard && waitedFor.All(p => Match.HasUsedAllVotes(p.Id)):
                BeginReveal(now);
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
        // In the Standard variant boards are shown one at a time. In Duo and in a large group they are all open
        // together under one timer (IKI-40-R8, IKI-40-R13).
        var together = Match.Variant != Variant.Standard;
        if (!(together ? Match.OpenAllBoards() : Match.NextVotingBoard()))
        {
            BeginReveal(now);
            return;
        }
        Phase = Phase.Voting;
        Deadline = Match.Variant == Variant.LargeGroup ? now + Match.Rules.GalleryTime(Match.OpenBoards.Count) : now.AddSeconds(Settings.VotingSeconds);
        _events.Add(new PhaseAdvanced(Phase.Voting));
        _events.Add(new VotingBoardAdvanced());
    }

    private void ShowNextBoard(DateTimeOffset now)
    {
        if (Match!.Variant != Variant.Standard || !Match.NextVotingBoard())
        {
            BeginReveal(now);
            return;
        }
        Deadline = now.AddSeconds(Settings.VotingSeconds);
        _events.Add(new VotingBoardAdvanced());
    }

    private void BeginReveal(DateTimeOffset now)
    {
        Match!.StartReveal();
        Phase = Phase.Reveal;
        RevealPaused = false;
        Deadline = RevealDeadline(now);
        _events.Add(new PhaseAdvanced(Phase.Reveal));
        _events.Add(new BoardRevealed());
    }

    /// <summary>Ends a match that cannot go on, and scores what has been played (IKI-40-R22).</summary>
    private void EndEarly()
    {
        Match!.Score();
        Phase = Phase.Scores;
        Deadline = null;
        _events.Add(new PhaseAdvanced(Phase.Scores));
        _events.Add(new MatchScored());
        _events.Add(new MatchEndedEarly());
    }

    private SeatedPlayer? NextHost() => _players.Where(p => p.Connected && p.Id != HostId).OrderBy(p => p.Seat).FirstOrDefault();

    /// <summary>The longest-seated connected player becomes host (IKI-18-R7).</summary>
    private void PassHostOn()
    {
        var next = NextHost();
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
        // A match with fewer than 2 of its players connected is on borrowed time (IKI-24-R9).
        var playing = Match is not null && Phase is not (Phase.Lobby or Phase.Scores) && !IsClosed;
        ShortSince = playing && Match!.Players.Count(p => p.Connected) < 2 ? ShortSince ?? now : null;
        return null;
    }
}
