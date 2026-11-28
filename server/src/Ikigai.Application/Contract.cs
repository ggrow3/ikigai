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

public sealed record SettingsDto(int WritingMinutes, int BuildingMinutes, int VotingSeconds, int ChoicePercent, bool ShowAuthors);

public sealed record PlayerSummary(string PlayerId, string DisplayName, int Seat, bool Connected, bool Ready, bool Spectator, int Score);

public sealed record SlotDto(string SlotId, string SubjectId, string Circle, string Text);

/// <summary>A card. AuthorId is empty in every message before Reveal, and after it where authors are not shown (IKI-25-R3).</summary>
public record CardDto(string CardId, string Text, string SuggestedCircle, string[] Circles, string AuthorId);

public sealed record RevealedCardDto(string CardId, string Text, string SuggestedCircle, string[] Circles, string AuthorId, int FunniestVotes, int AccurateVotes)
    : CardDto(CardId, Text, SuggestedCircle, Circles, AuthorId);

public sealed record BoardDto(string SubjectId, RevealedCardDto[] Cards, bool Submitted);

public sealed record ProgressDto(string PlayerId, int Done, int Total, bool Ready);

public sealed record MyVotesDto(string? Funniest, string? Accurate);

public sealed record VotingBoardDto(
    string SubjectId, CardDto[] Cards, int BoardNumber, int BoardCount, int VotersDone, int VotersExpected, MyVotesDto MyVotes, string[] MyCardIds);

public sealed record RevealedBoardDto(string SubjectId, RevealedCardDto[] Cards, int BoardNumber, int BoardCount);

public sealed record ScoreRowDto(string PlayerId, int Rank, bool Winner, int Total, int FromChoices, int FromFunniest, int FromAccurate);

public sealed record AwardDto(string CardId, string Text, string AuthorId, string SubjectId, int Votes);

public sealed record AwardsDto(AwardDto[] Funniest, AwardDto[] Accurate);

public sealed record ScoresDto(ScoreRowDto[] Leaderboard, AwardsDto Awards);

/// <summary>
/// The whole room as one player may see it (IKI-16-R5). ServerTime is the server's clock when it was made, so that
/// the client can count down to the deadline whatever its own clock says (IKI-24-R2).
/// </summary>
public sealed record RoomSnapshot(
    string RoomCode, int Version, string Phase, DateTimeOffset? Deadline, string HostId, string ViewerId, SettingsDto Settings, PlayerSummary[] Players,
    ProgressDto[] Progress, SlotDto[] MySlots, CardDto[] MyHand, int ChoiceLimit, BoardDto[] Boards, VotingBoardDto? Voting, RevealedBoardDto? Reveal,
    ScoresDto? Scores, DateTimeOffset ServerTime);

// The events. Each carries the room's version (IKI-16-R6). The name of the record, without "Event", is the name
// of the event on the hub.
public sealed record RoomSnapshotEvent(int Version, RoomSnapshot Snapshot);
public sealed record PlayerJoinedEvent(int Version, PlayerSummary Player);
public sealed record PlayerLeftEvent(int Version, string PlayerId);
public sealed record PlayerConnectionChangedEvent(int Version, PlayerSummary Player);
public sealed record HostChangedEvent(int Version, string PlayerId);
public sealed record SettingsChangedEvent(int Version, SettingsDto Settings);
public sealed record PhaseChangedEvent(int Version, string Phase, DateTimeOffset? Deadline);
public sealed record SlotsAssignedEvent(int Version, SlotDto[] Slots);
public sealed record ProgressChangedEvent(int Version, ProgressDto[] Progress);
public sealed record HandDealtEvent(int Version, CardDto[] Cards, int ChoiceLimit);
public sealed record VotingBoardShownEvent(int Version, VotingBoardDto Board, DateTimeOffset? Deadline);
public sealed record VoteProgressChangedEvent(int Version, int VotersDone);
public sealed record BoardRevealedEvent(int Version, RevealedBoardDto Board);
public sealed record CardRemovedEvent(int Version, string CardId);
public sealed record ScoresPublishedEvent(int Version, ScoresDto Scores);
public sealed record RoomClosedEvent(int Version, string Reason);

/// <summary>Sent to one connection: the same player has opened the room elsewhere, and the seat has moved there (IKI-24-R12).</summary>
public sealed record ConnectionReplacedEvent(int Version, string RoomCode);
