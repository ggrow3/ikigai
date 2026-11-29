// The small types of the Match context (IKI-34): its value objects, entities and enumerations.
using System.Text;
using Ikigai.Domain.Identity;
using Ikigai.Domain.Shared;

namespace Ikigai.Domain.Matches;

/// <summary>The phases of a room, in the only order a match moves through them (IKI-14-R1).</summary>
public enum Phase
{
    Lobby,
    Writing,
    Building,
    Voting,
    Reveal,
    Scores,
}

/// <summary>The form of the game chosen from the player count when a match starts (IKI-40).</summary>
public enum Variant
{
    Duo,
    Standard,
    LargeGroup,
}

public enum VoteCategory
{
    Funniest,
    Accurate,
}

/// <summary>The error codes of the message contract (IKI-16).</summary>
public enum ErrorCode
{
    RoomNotFound,
    RoomFull,
    NameTaken,
    NameInvalid,
    NotHost,
    WrongPhase,
    NotYourSlot,
    NotYourCard,
    TextInvalid,
    CircleInvalid,
    ChoiceLimitReached,
    OwnCardVote,
    CardNotOnBoard,
    TooFewPlayers,
    RateLimited,
    TryAgain,
    IntroductionsOff,
}

/// <summary>Why a method refused to change the room. The room is unchanged (IKI-34-R7).</summary>
public sealed record RuleViolation(ErrorCode Code);

/// <summary>A room's code: 5 characters from an alphabet without 0, O, 1 and I, which are easy to misread (IKI-17-R1).</summary>
public readonly record struct RoomCode
{
    public const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    public const int Length = 5;

    private RoomCode(string value) => Value = value;

    public string Value { get; }

    /// <summary>Reads a typed code. Lower case and surrounding spaces are fine (IKI-17-R8).</summary>
    public static bool TryCreate(string? typed, out RoomCode code)
    {
        var value = new string((typed ?? "").Where(c => !char.IsWhiteSpace(c)).ToArray()).ToUpperInvariant();
        var valid = value.Length == Length && value.All(Alphabet.Contains);
        code = valid ? new RoomCode(value) : default;
        return valid;
    }

    public static RoomCode Generate(IRandomSource random)
    {
        var letters = new char[Length];
        for (var i = 0; i < Length; i++) letters[i] = Alphabet[Math.Min(Alphabet.Length - 1, (int)(random.Next() * Alphabet.Length))];
        return new RoomCode(new string(letters));
    }

    public override string ToString() => Value;
}

/// <summary>The name a player goes by in one room: 1 to 20 characters once cleaned (IKI-17-R4, IKI-25-R5).</summary>
public sealed record DisplayName
{
    public const int MaxLength = 20;

    private DisplayName(string value) => Value = value;

    public string Value { get; }

    public static bool TryCreate(string? typed, out DisplayName name)
    {
        var cleaned = new StringBuilder();
        foreach (var letter in (typed ?? "").Trim())
            if (!char.IsControl(letter)) cleaned.Append(letter);
        var value = cleaned.ToString().Trim();
        var valid = value.Length is >= 1 and <= MaxLength;
        name = valid ? new DisplayName(value) : null!;
        return valid;
    }

    /// <summary>Names are unique within a room whatever their letter case.</summary>
    public bool SameAs(DisplayName other) => string.Equals(Value, other.Value, StringComparison.OrdinalIgnoreCase);

    public override string ToString() => Value;
}

/// <summary>The settings a host can change in the lobby. Their starting values and their limits are in the rule set (IKI-14, IKI-50).</summary>
/// <summary>Introductions is whether players answer the introduction questions in the lobby; it starts off (IKI-57-R1).</summary>
/// <summary>AntiIkigai is whether half of the cards written are anti cards; it starts off (IKI-60-R1).</summary>
public sealed record MatchSettings(int WritingSeconds, int BuildingSeconds, int VotingSeconds, int ChoicePercent, bool ShowAuthors, bool Introductions = false, bool AntiIkigai = false)
{
    /// <summary>The settings of the standard rule set.</summary>
    public static MatchSettings Default => ShippedRules.Standard.DefaultSettings;
}

/// <summary>A player with a seat in a room.</summary>
public sealed class SeatedPlayer(PlayerId id, DisplayName name, int seat, bool spectator)
{
    public PlayerId Id { get; } = id;
    public DisplayName Name { get; } = name;
    public int Seat { get; } = seat;
    public bool Connected { get; internal set; } = true;

    /// <summary>When their connection went, or null while they are connected (IKI-24-R4).</summary>
    public DateTimeOffset? DisconnectedAt { get; internal set; }
    public bool Ready { get; internal set; }

    /// <summary>Someone who joined after the match started. They play from the next match (IKI-40-R17).</summary>
    public bool Spectator { get; internal set; } = spectator;
}

/// <summary>A card an author has been asked to write about a subject for a circle.</summary>
public sealed class WritingSlot(string id, PlayerId author, PlayerId subject, Circle circle)
{
    public string Id { get; } = id;
    public PlayerId Author { get; } = author;
    public PlayerId Subject { get; } = subject;
    public Circle Circle { get; } = circle;

    /// <summary>What the author has written so far, cleaned. Empty until they write something.</summary>
    public string Text { get; internal set; } = "";

    /// <summary>The slot asks the opposite question for its circle, and its card will be an anti card (IKI-60-R3).</summary>
    public bool Anti { get; init; }
}

/// <summary>A card in a match: who wrote it, who it is about, and where its subject placed it.</summary>
public sealed class MatchCard(string id, PlayerId author, PlayerId subject, Circle suggestedCircle, CardText text)
{
    public string Id { get; } = id;
    public PlayerId Author { get; } = author;
    public PlayerId Subject { get; } = subject;
    public Circle SuggestedCircle { get; } = suggestedCircle;
    public CardText Text { get; } = text;

    /// <summary>The card answers the opposite question for its circle, and belongs to its subject's anti board (IKI-60-R5, IKI-60-R7).</summary>
    public bool Anti { get; init; }

    /// <summary>The circles its subject placed it in, or null while it is not chosen. For an anti card they are its anti circles.</summary>
    public CircleSet? Circles { get; private set; }

    /// <summary>Removed by the host: it neither shows nor scores (IKI-25-R8).</summary>
    public bool Removed { get; private set; }

    public bool IsChosen => Circles is not null && !Removed;

    public void Place(CircleSet? circles) => Circles = circles;

    public void Remove() => Removed = true;
}

/// <summary>The cards a subject chose from their hand.</summary>
public sealed class Board(PlayerId subject, int choiceLimit)
{
    public PlayerId Subject { get; } = subject;

    /// <summary>How many cards of their hand the subject may choose (IKI-20-R4).</summary>
    public int ChoiceLimit { get; } = choiceLimit;

    public bool Submitted { get; internal set; }

    /// <summary>
    /// Its subject was absent when Building ended and had placed no card, so the board is passed over in Voting and
    /// in the Reveal (IKI-40-R19).
    /// </summary>
    public bool Skipped { get; internal set; }
}

/// <summary>One player's choice of funniest or most accurate card on a board.</summary>
public sealed record Vote(PlayerId Voter, PlayerId Subject, VoteCategory Category, string Card);

/// <summary>One player's line on the leaderboard (IKI-22-R6).</summary>
/// <summary>CardsWritten is how many cards the player wrote, so that totals can be judged per card (IKI-40-R23).</summary>
public sealed record ScoreLine(PlayerId Player, int FromChoices, int FromFunniest, int FromAccurate, int Total, int Rank, int CardsWritten = 0);

/// <summary>The result of a match (IKI-22). Compared by value.</summary>
public sealed class Scoreboard(IReadOnlyList<ScoreLine> lines, IReadOnlyList<string> funniestCards, IReadOnlyList<string> mostAccurateCards)
{
    /// <summary>Highest total first.</summary>
    public IReadOnlyList<ScoreLine> Lines { get; } = lines;
    public IReadOnlyList<PlayerId> Winners { get; } = lines.Where(l => l.Rank == 1).Select(l => l.Player).ToList();
    public IReadOnlyList<string> FunniestCards { get; } = funniestCards;
    public IReadOnlyList<string> MostAccurateCards { get; } = mostAccurateCards;
}

/// <summary>Something that happened in a room (IKI-34-R6). The application layer turns these into messages.</summary>
public abstract record DomainEvent;
public sealed record PlayerSeated(PlayerId Player) : DomainEvent;
public sealed record PlayerUnseated(PlayerId Player) : DomainEvent;
public sealed record PlayerConnectionChanged(PlayerId Player) : DomainEvent;
public sealed record HostChanged(PlayerId Host) : DomainEvent;
public sealed record SettingsChanged : DomainEvent;
public sealed record MatchStarted : DomainEvent;
public sealed record PhaseAdvanced(Phase Phase) : DomainEvent;
public sealed record SlotSaved(PlayerId Author) : DomainEvent;
public sealed record PlayerReadyChanged(PlayerId Player) : DomainEvent;
public sealed record HandsDealt : DomainEvent;
public sealed record CardPlaced(PlayerId Subject) : DomainEvent;
public sealed record BoardSubmitted(PlayerId Subject) : DomainEvent;
public sealed record VoteCast(PlayerId Voter) : DomainEvent;
public sealed record VotingBoardAdvanced : DomainEvent;
public sealed record RevealPauseChanged : DomainEvent;
public sealed record CardRemoved(string Card) : DomainEvent;
public sealed record BoardRevealed : DomainEvent;
public sealed record MatchScored : DomainEvent;
public sealed record MatchEndedEarly : DomainEvent;
public sealed record RoomClosed(string Reason) : DomainEvent;
public sealed record IntroductionQuestionsChosen : DomainEvent;
public sealed record IntroductionAnswerSaved(PlayerId Player) : DomainEvent;

// A room written down whole, as plain data (IKI-34-R8). The store keeps this and nothing else; Room.Restore reads
// it back. These types hold no rule.
public sealed record PlayerState(string Id, string Name, int Seat, bool Connected, bool Ready, bool Spectator, DateTimeOffset? DisconnectedAt);
public sealed record SlotState(string Id, string Author, string Subject, Circle Circle, string Text, bool Anti = false);
public sealed record CardState(string Id, string Author, string Subject, Circle SuggestedCircle, string Text, IReadOnlyList<Circle>? Circles, bool Removed, bool Anti = false);
public sealed record BoardState(string Subject, int ChoiceLimit, bool Submitted, bool Skipped = false);
public sealed record VoteState(string Voter, string Subject, VoteCategory Category, string Card);
public sealed record MatchState(
    Variant Variant, IReadOnlyList<PlayerState> Players, IReadOnlyList<SlotState> Slots, IReadOnlyList<CardState> Cards, IReadOnlyList<BoardState> Boards,
    IReadOnlyList<VoteState> Votes, IReadOnlyList<string> VotingOrder, int VotingIndex, int RevealIndex, bool Scored);
public sealed record RoomState(
    string Code, int Version, Phase Phase, DateTimeOffset? Deadline, string HostId, MatchSettings Settings, IReadOnlyList<PlayerState> Players, int NextSeat,
    MatchState? Match, DateTimeOffset LastActivity, DateTimeOffset? ShortSince, bool RevealPaused = false,
    // The rule set the match was started under (IKI-50-R6). Null in a room with no match, and in a room written
    // down before rule sets were recorded, which was played under the first standard one.
    string? RuleSetId = null, int RuleSetVersion = 0,
    // The room's introduction questions and the answers given (IKI-57). Null in a room that has never had them on.
    IntroductionState? Introduction = null);
public sealed record IntroductionAnswerState(string Player, string Question, string Text);
public sealed record IntroductionState(IReadOnlyList<string> Questions, IReadOnlyList<IntroductionAnswerState> Answers);

/// <summary>Another server instance saved the room first, so this change was made to an old copy (IKI-32-R5).</summary>
public sealed class RoomChangedElsewhereException() : Exception("The room was changed by someone else first.");

/// <summary>Where rooms are kept. Each is loaded and saved whole (IKI-34-R8). The infrastructure layer implements it.</summary>
public interface IRoomRepository
{
    Task<Room?> Get(RoomCode code);
    Task<bool> Add(Room room);
    /// <summary>Saves a room that was loaded at a version. Throws RoomChangedElsewhereException if the stored room has moved on since (IKI-32-R4).</summary>
    Task Save(Room room, int expectedVersion);
    Task Remove(RoomCode code);

    /// <summary>The rooms that need looking at: a phase timer or a grace period has run out (IKI-24-R3).</summary>
    Task<IReadOnlyList<RoomCode>> FindDue(DateTimeOffset now);
}
