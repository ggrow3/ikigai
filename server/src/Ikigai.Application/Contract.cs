// The message contract of the match hub (IKI-16): the answers to commands, the events and the data they carry.
// These are data transfer types, separate from the domain classes; the view builder maps one to the other. The
// client's copy is web/src/domain/match/contract.ts. Property names are sent in camelCase.
namespace Ikigai.Application;

/// <summary>The answer to a command (IKI-16-R3, IKI-16-R4).</summary>
public sealed record CommandResult(bool Ok, string? ErrorCode = null, string? Message = null)
{
    public static readonly CommandResult Accepted = new(true);
}

/// <summary>The answer to CreateRoom and JoinRoom, which also say which room the caller is now in.</summary>
public sealed record RoomResult(bool Ok, string? RoomCode = null, string? ErrorCode = null, string? Message = null);

public sealed record SettingsDto(int WritingMinutes, int BuildingMinutes, int VotingSeconds, int ChoicePercent, bool ShowAuthors, bool Introductions = false, bool AntiIkigai = false);

// Introductions (IKI-57). Kind is "biographical" or "interpersonal". Answered is a count, never a text (IKI-57-R8).
public sealed record QuestionDto(string QuestionId, string Kind, string Text);
public sealed record AnsweredDto(string PlayerId, int Answered);
public sealed record AnswerDto(string PlayerId, string QuestionId, string Text);

/// <summary>
/// The introductions as one player may see them. MyAnswers are the receiver's own. SubjectAnswers are those of the
/// players the receiver writes about, and are empty in the lobby, for someone watching, and with Introductions off
/// (IKI-57-R11, IKI-57-R14, IKI-57-R17).
/// </summary>
public sealed record IntroductionDto(QuestionDto[] Questions, AnsweredDto[] Answered, AnswerDto[] MyAnswers, AnswerDto[] SubjectAnswers);

public sealed record PlayerSummary(string PlayerId, string DisplayName, int Seat, bool Connected, bool Ready, bool Spectator, int Score);

/// <summary>Anti says the slot asks the opposite question for its circle (IKI-60-R4).</summary>
public sealed record SlotDto(string SlotId, string SubjectId, string Circle, string Text, bool Anti = false);

/// <summary>
/// A card. AuthorId is empty in every message before Reveal, and after it where authors are not shown (IKI-25-R3).
/// In the Duo variant it is always given, since each player knows who wrote their cards (IKI-40-R7).
/// </summary>
public record CardDto(string CardId, string Text, string SuggestedCircle, string[] Circles, string AuthorId, bool Anti = false);

public sealed record RevealedCardDto(string CardId, string Text, string SuggestedCircle, string[] Circles, string AuthorId, int FunniestVotes, int AccurateVotes, bool Anti = false)
    : CardDto(CardId, Text, SuggestedCircle, Circles, AuthorId, Anti);

public sealed record BoardDto(string SubjectId, RevealedCardDto[] Cards, bool Submitted);

public sealed record ProgressDto(string PlayerId, int Done, int Total, bool Ready);

public sealed record MyVotesDto(string? Funniest, string? Accurate);

/// <summary>How many votes of each category the receiver still has to give across the gallery of a large group (IKI-40-R13).</summary>
public sealed record VotesLeftDto(int Funniest, int Accurate);

public sealed record VotingBoardDto(
    string SubjectId, CardDto[] Cards, int BoardNumber, int BoardCount, int VotersDone, int VotersExpected, MyVotesDto MyVotes, string[] MyCardIds);

public sealed record RevealedBoardDto(string SubjectId, RevealedCardDto[] Cards, int BoardNumber, int BoardCount);

/// <summary>CardsWritten and PointsPerCard let a player who wrote fewer cards be judged fairly (IKI-40-R23).</summary>
public sealed record ScoreRowDto(
    string PlayerId, int Rank, bool Winner, int Total, int FromChoices, int FromFunniest, int FromAccurate, int CardsWritten = 0, double PointsPerCard = 0);

public sealed record AwardDto(string CardId, string Text, string AuthorId, string SubjectId, int Votes);

public sealed record AwardsDto(AwardDto[] Funniest, AwardDto[] Accurate);

public sealed record ScoresDto(ScoreRowDto[] Leaderboard, AwardsDto Awards);

// The rule values of a room (IKI-50-R8): the same shape as the rules of a rule set document, with its id, version
// and name. The client shows limits and counts from these and holds no copy of its own for a room on a server.
public sealed record PlayerRowDto(int From, int To, string Variant, int SlotsPerSubject, int AuthorsPerSubject, int VotesPerCategory);
public sealed record PointsDto(int PerCircle, int PerVote);
public sealed record LimitsDto(int Default, int Min, int Max);
public sealed record TimersDto(LimitsDto WritingSeconds, LimitsDto BuildingSeconds, LimitsDto VotingSeconds, int GallerySecondsPerBoard, int GallerySecondsCap, int RevealSecondsPerBoard);
public sealed record ChoiceDto(LimitsDto Percent, int WholeHandBelow);
public sealed record RulesDto(string Id, int Version, string Name, PlayerRowDto[] Variants, PointsDto Points, TimersDto Timers, ChoiceDto Choice, bool ShowAuthors);

/// <summary>
/// The whole room as one player may see it (IKI-16-R5). ServerTime is the server's clock when it was made, so that
/// the client can count down to the deadline whatever its own clock says (IKI-24-R2).
/// </summary>
public sealed record RoomSnapshot(
    string RoomCode, int Version, string Phase, DateTimeOffset? Deadline, string HostId, string ViewerId, SettingsDto Settings, PlayerSummary[] Players,
    ProgressDto[] Progress, SlotDto[] MySlots, CardDto[] MyHand, int ChoiceLimit, BoardDto[] Boards, VotingBoardDto? Voting, RevealedBoardDto? Reveal,
    ScoresDto? Scores, DateTimeOffset ServerTime,
    // The variant of the match being played, or null in the lobby (IKI-40-R1). Gallery and VotesLeft are given while a
    // large group votes on every board together (IKI-40-R13). RevealPaused is true while its host has paused the
    // reveal (IKI-40-R16).
    string? Variant = null, VotingBoardDto[]? Gallery = null, VotesLeftDto? VotesLeft = null, bool RevealPaused = false,
    // The rule set in use: the one the match was started under, or in the lobby the one the next match will be (IKI-50-R8).
    RulesDto? Rules = null,
    // The room's introductions, or null in a room that has never had them on (IKI-57).
    IntroductionDto? Introduction = null);

// The events. Each carries the room's version (IKI-16-R6). The name of the record, without "Event", is the name
// of the event on the hub.
public sealed record RoomSnapshotEvent(int Version, RoomSnapshot Snapshot);
public sealed record PlayerJoinedEvent(int Version, PlayerSummary Player);
public sealed record PlayerLeftEvent(int Version, string PlayerId);
public sealed record PlayerConnectionChangedEvent(int Version, PlayerSummary Player);
public sealed record HostChangedEvent(int Version, string PlayerId);
public sealed record SettingsChangedEvent(int Version, SettingsDto Settings);
public sealed record PhaseChangedEvent(int Version, string Phase, DateTimeOffset? Deadline, string? Variant = null);
public sealed record SlotsAssignedEvent(int Version, SlotDto[] Slots);
public sealed record ProgressChangedEvent(int Version, ProgressDto[] Progress);
public sealed record HandDealtEvent(int Version, CardDto[] Cards, int ChoiceLimit);
public sealed record VotingBoardShownEvent(int Version, VotingBoardDto Board, DateTimeOffset? Deadline);
public sealed record VoteProgressChangedEvent(int Version, int VotersDone);
public sealed record BoardRevealedEvent(int Version, RevealedBoardDto Board, DateTimeOffset? Deadline = null);

/// <summary>Sent to one player: every board of a large group, to vote on together, with that player's own votes (IKI-40-R13).</summary>
public sealed record VotingGalleryShownEvent(int Version, VotingBoardDto[] Boards, VotesLeftDto VotesLeft, DateTimeOffset? Deadline);

/// <summary>The host of a large group has paused the reveal, or let it carry on (IKI-40-R16).</summary>
public sealed record RevealPauseChangedEvent(int Version, bool Paused, DateTimeOffset? Deadline);
public sealed record CardRemovedEvent(int Version, string CardId);
public sealed record ScoresPublishedEvent(int Version, ScoresDto Scores);
public sealed record RoomClosedEvent(int Version, string Reason);

/// <summary>Sent to the room: its introduction questions, and how many of them each player has answered (IKI-57-R8).</summary>
public sealed record IntroductionChangedEvent(int Version, QuestionDto[] Questions, AnsweredDto[] Answered);

/// <summary>Sent to one author when a match starts: the answers of the players they write about (IKI-57-R11).</summary>
public sealed record IntroductionsShownEvent(int Version, AnswerDto[] Answers);

/// <summary>Sent to one connection: the same player has opened the room elsewhere, and the seat has moved there (IKI-24-R12).</summary>
public sealed record ConnectionReplacedEvent(int Version, string RoomCode);
