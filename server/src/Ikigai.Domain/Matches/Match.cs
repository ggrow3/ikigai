using Ikigai.Domain.Identity;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Matches;

/// <summary>
/// One pass through Writing, Building, Voting, Reveal and Scores. An entity inside the Room aggregate: only the
/// Room calls the methods that change it, after checking the phase and who is asking (IKI-34-R4). Each method here
/// keeps the match's own invariants: a slot is edited only by its author, a card is placed only by its subject, a
/// board never holds more cards than its limit, there is one vote per voter, category and board, and nobody votes
/// for their own card.
/// </summary>
public sealed class Match
{
    private readonly List<WritingSlot> _slots;
    private readonly List<MatchCard> _cards = [];
    private readonly List<Board> _boards = [];
    private readonly List<Vote> _votes = [];
    private List<PlayerId> _votingOrder = [];

    internal Match(IReadOnlyList<SeatedPlayer> players, Variant variant)
    {
        Players = players.OrderBy(p => p.Seat).ToList();
        Variant = variant;
        _slots = SlotAllocator.Allocate(Players.Select((p, index) => (p.Id, index)).ToList(), variant);
    }

    /// <summary>Reads a match back from what was written down. A player who still has a seat is the room's own object.</summary>
    internal Match(MatchState state, Func<PlayerId, SeatedPlayer?> seated)
    {
        Players = state.Players.Select(p => seated(new PlayerId(p.Id)) ?? Room.PlayerFrom(p)).ToList();
        Variant = state.Variant;
        _slots = state.Slots.Select(s => new WritingSlot(s.Id, new PlayerId(s.Author), new PlayerId(s.Subject), s.Circle) { Text = s.Text }).ToList();
        foreach (var saved in state.Cards)
        {
            var card = new MatchCard(saved.Id, new PlayerId(saved.Author), new PlayerId(saved.Subject), saved.SuggestedCircle, CardText.Create(saved.Text));
            if (saved.Circles is { Count: > 0 }) card.Place(CircleSet.Of(saved.Circles));
            if (saved.Removed) card.Remove();
            _cards.Add(card);
        }
        _boards.AddRange(state.Boards.Select(b => new Board(new PlayerId(b.Subject), b.ChoiceLimit) { Submitted = b.Submitted }));
        _votes.AddRange(state.Votes.Select(v => new Vote(new PlayerId(v.Voter), new PlayerId(v.Subject), v.Category, v.Card)));
        _votingOrder = state.VotingOrder.Select(id => new PlayerId(id)).ToList();
        VotingIndex = state.VotingIndex;
        RevealIndex = state.RevealIndex;
        if (state.Scored) Score();
    }

    /// <summary>The match written down whole.</summary>
    internal MatchState ToState() => new(
        Variant,
        Players.Select(Room.StateOf).ToList(),
        _slots.Select(s => new SlotState(s.Id, s.Author.Value, s.Subject.Value, s.Circle, s.Text)).ToList(),
        _cards.Select(c => new CardState(c.Id, c.Author.Value, c.Subject.Value, c.SuggestedCircle, c.Text.Value, c.Circles?.Circles.ToList(), c.Removed)).ToList(),
        _boards.Select(b => new BoardState(b.Subject.Value, b.ChoiceLimit, b.Submitted)).ToList(),
        _votes.Select(v => new VoteState(v.Voter.Value, v.Subject.Value, v.Category, v.Card)).ToList(),
        _votingOrder.Select(id => id.Value).ToList(),
        VotingIndex,
        RevealIndex,
        Scoreboard is not null);

    /// <summary>The players of this match, in seat order. The list is fixed when the match starts (IKI-18-R5).</summary>
    public IReadOnlyList<SeatedPlayer> Players { get; }
    public Variant Variant { get; }
    public IReadOnlyList<WritingSlot> Slots => _slots;
    public IReadOnlyList<MatchCard> Cards => _cards;
    public IReadOnlyList<Board> Boards => _boards;
    public IReadOnlyList<Vote> Votes => _votes;

    /// <summary>The subjects whose boards are voted on, in seat order (IKI-21-R1).</summary>
    public IReadOnlyList<PlayerId> VotingOrder => _votingOrder;
    public int VotingIndex { get; private set; } = -1;
    public PlayerId? VotingSubject => VotingIndex >= 0 && VotingIndex < _votingOrder.Count ? _votingOrder[VotingIndex] : null;
    public int RevealIndex { get; private set; } = -1;
    public PlayerId? RevealSubject => RevealIndex >= 0 && RevealIndex < Players.Count ? Players[RevealIndex].Id : null;
    public Scoreboard? Scoreboard { get; private set; }

    public bool IsPlaying(PlayerId player) => Players.Any(p => p.Id == player);

    /// <summary>How many of an author's slots have text, and how many they have.</summary>
    public (int Done, int Total) SlotProgress(PlayerId author)
    {
        var own = _slots.Where(s => s.Author == author).ToList();
        return (own.Count(s => s.Text.Length > 0), own.Count);
    }

    /// <summary>The cards written about a subject, in the order they were dealt.</summary>
    public IReadOnlyList<MatchCard> HandOf(PlayerId subject) => _cards.Where(c => c.Subject == subject && !c.Removed).ToList();

    /// <summary>The cards a subject chose.</summary>
    public IReadOnlyList<MatchCard> BoardOf(PlayerId subject) => _cards.Where(c => c.Subject == subject && c.IsChosen).ToList();

    public Board? BoardFor(PlayerId subject) => _boards.FirstOrDefault(b => b.Subject == subject);

    /// <summary>The players who have a vote to give on a board: those who did not write every card on it (IKI-21-R6).</summary>
    public IReadOnlyList<PlayerId> ExpectedVoters(PlayerId subject)
    {
        var board = BoardOf(subject);
        return Players.Select(p => p.Id).Where(player => board.Any(card => card.Author != player)).ToList();
    }

    /// <summary>How many of the expected voters have given both of their votes on a board.</summary>
    public int VotersDone(PlayerId subject) => ExpectedVoters(subject).Count(voter => HasVotedFully(voter, subject));

    public bool HasVotedFully(PlayerId voter, PlayerId subject) =>
        Enum.GetValues<VoteCategory>().All(category => _votes.Any(v => v.Voter == voter && v.Subject == subject && v.Category == category));

    public int VotesFor(string cardId, VoteCategory category) => _votes.Count(v => v.Card == cardId && v.Category == category);

    internal RuleViolation? SaveSlot(PlayerId author, string slotId, string text)
    {
        var slot = _slots.FirstOrDefault(s => s.Id == slotId && s.Author == author);
        if (slot is null) return new RuleViolation(ErrorCode.NotYourSlot);
        var cleaned = CardText.Clean(text);
        if (cleaned.Length > CardText.MaxLength) return new RuleViolation(ErrorCode.TextInvalid);
        slot.Text = cleaned;
        return null;
    }

    /// <summary>
    /// Turns every slot with text into a card, deals each subject their hand in a random order, and sets each
    /// board's choice limit (IKI-19-R8, IKI-20-R1, IKI-20-R4). A subject with no cards has nothing to submit.
    /// </summary>
    internal void DealHands(IRandomSource random, int choicePercent)
    {
        var written = _slots.Where(s => s.Text.Length > 0).ToList();
        for (var i = written.Count - 1; i > 0; i--)
        {
            var j = Math.Min(i, (int)(random.Next() * (i + 1)));
            (written[i], written[j]) = (written[j], written[i]);
        }
        foreach (var slot in written)
            _cards.Add(new MatchCard($"c{_cards.Count + 1}", slot.Author, slot.Subject, slot.Circle, CardText.Create(slot.Text)));
        foreach (var player in Players)
        {
            var hand = HandOf(player.Id).Count;
            _boards.Add(new Board(player.Id, (hand * choicePercent + 99) / 100) { Submitted = hand == 0 });
        }
    }

    internal RuleViolation? PlaceCard(PlayerId subject, string cardId, IReadOnlyCollection<Circle> circles)
    {
        var board = BoardFor(subject);
        if (board is null || board.Submitted) return new RuleViolation(ErrorCode.WrongPhase);
        var card = _cards.FirstOrDefault(c => c.Id == cardId && c.Subject == subject && !c.Removed);
        if (card is null) return new RuleViolation(ErrorCode.NotYourCard);
        if (circles.Any(c => !Enum.IsDefined(c))) return new RuleViolation(ErrorCode.CircleInvalid);
        if (circles.Count > 0 && !card.IsChosen && BoardOf(subject).Count >= board.ChoiceLimit) return new RuleViolation(ErrorCode.ChoiceLimitReached);
        card.Place(circles.Count == 0 ? null : CircleSet.Of(circles));
        return null;
    }

    internal RuleViolation? SubmitBoard(PlayerId subject)
    {
        var board = BoardFor(subject);
        if (board is null) return new RuleViolation(ErrorCode.WrongPhase);
        board.Submitted = true;
        return null;
    }

    /// <summary>Locks every board as it stands and works out whose boards are voted on (IKI-20-R8, IKI-21-R1).</summary>
    internal void LockBoards()
    {
        foreach (var board in _boards) board.Submitted = true;
        _votingOrder = Players.Select(p => p.Id).Where(subject => BoardOf(subject).Count > 0).ToList();
        VotingIndex = -1;
    }

    /// <summary>Shows the next board to vote on. False when there is none left.</summary>
    internal bool NextVotingBoard()
    {
        // A board whose cards the host has all removed is passed over.
        do VotingIndex++;
        while (VotingIndex < _votingOrder.Count && BoardOf(_votingOrder[VotingIndex]).Count == 0);
        return VotingIndex < _votingOrder.Count;
    }

    internal RuleViolation? CastVote(PlayerId voter, PlayerId subject, VoteCategory category, string cardId)
    {
        var card = subject == VotingSubject ? BoardOf(subject).FirstOrDefault(c => c.Id == cardId) : null;
        if (card is null || !Enum.IsDefined(category)) return new RuleViolation(ErrorCode.CardNotOnBoard);
        if (card.Author == voter) return new RuleViolation(ErrorCode.OwnCardVote);
        _votes.RemoveAll(v => v.Voter == voter && v.Subject == subject && v.Category == category);
        _votes.Add(new Vote(voter, subject, category, cardId));
        return null;
    }

    internal RuleViolation? RemoveCard(string cardId)
    {
        var card = _cards.FirstOrDefault(c => c.Id == cardId && c.IsChosen);
        if (card is null) return new RuleViolation(ErrorCode.CardNotOnBoard);
        card.Remove();
        _votes.RemoveAll(v => v.Card == cardId);
        return null;
    }

    internal void StartReveal() => RevealIndex = 0;

    /// <summary>Moves to the next board. False when the last one has been shown.</summary>
    internal bool NextRevealBoard()
    {
        if (RevealIndex + 1 >= Players.Count) return false;
        RevealIndex++;
        return true;
    }

    internal void Score() => Scoreboard = ScoreCalculator.Calculate(_cards, _votes, Players.Select(p => p.Id).ToList());
}
