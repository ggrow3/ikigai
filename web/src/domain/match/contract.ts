// The messages between the client and the match hub (IKI-16): the commands a client sends, the events the server
// sends and the data they carry. Until the server exists these types are written by hand; IKI-16-R8 will have them
// generated from the server's types. They are plain data, separate from the read model built from them.
import type { Circle } from '../shared/circle';
import { defaultSettingsOf, settingsLimitsOf, type RuleValues } from './ruleValues';
import { standardRules } from './standardRules';
import type { Variant } from './variant';

export type Phase = 'Lobby' | 'Writing' | 'Building' | 'Voting' | 'Reveal' | 'Scores';
export const phases: readonly Phase[] = ['Lobby', 'Writing', 'Building', 'Voting', 'Reveal', 'Scores'];

export type VoteCategory = 'funniest' | 'accurate';
export const voteCategories: readonly VoteCategory[] = ['funniest', 'accurate'];

export type ErrorCode =
  | 'RoomNotFound' | 'RoomFull' | 'NameTaken' | 'NameInvalid' | 'NotHost' | 'WrongPhase' | 'NotYourSlot' | 'NotYourCard'
  | 'TextInvalid' | 'CircleInvalid' | 'ChoiceLimitReached' | 'OwnCardVote' | 'CardNotOnBoard' | 'TooFewPlayers' | 'RateLimited' | 'TryAgain'
  | 'IntroductionsOff';

/** The answer to a command (IKI-16-R3, IKI-16-R4). */
export type CommandResult = { ok: true } | { ok: false; errorCode: ErrorCode; message: string };
/** The answer to CreateRoom and JoinRoom, which also say which room the caller is now in. */
export type RoomResult = { ok: true; roomCode: string } | { ok: false; errorCode: ErrorCode; message: string };

/** The settings a host can change in the lobby. Their starting values and limits are in the rule set (IKI-14, IKI-50). */
export interface Settings {
  writingMinutes: number;
  buildingMinutes: number;
  votingSeconds: number;
  /** The share of their hand a player may choose, in percent, rounded up to a whole card. */
  choicePercent: number;
  showAuthors: boolean;
  /** Whether players answer the introduction questions in the lobby. Left out means off (IKI-57-R1). */
  introductions?: boolean;
  /** Whether half of the cards written are anti cards. Left out, it is off (IKI-60-R1). */
  antiIkigai?: boolean;
}

/** The most characters an introduction answer may have (IKI-57-R6). */
export const introductionAnswerMax = 120;
/** How many introduction questions a room asks (IKI-57-R2). */
export const introductionQuestionCount = 6;

export type QuestionKind = 'biographical' | 'interpersonal';
/** One of the questions a room asks every player (IKI-57-R3). */
export interface QuestionDto {
  questionId: string;
  kind: QuestionKind;
  text: string;
}
/** How many questions a player has answered: a count, never an answer (IKI-57-R8). */
export interface AnsweredDto {
  playerId: string;
  answered: number;
}
export interface AnswerDto {
  playerId: string;
  questionId: string;
  text: string;
}
/**
 * The introductions as one player may see them. `myAnswers` are the receiver's own. `subjectAnswers` are those of
 * the players the receiver writes about; they are empty in the lobby, for someone watching, and with Introductions
 * off (IKI-57-R11, IKI-57-R14).
 */
export interface IntroductionDto {
  questions: QuestionDto[];
  answered: AnsweredDto[];
  myAnswers: AnswerDto[];
  subjectAnswers: AnswerDto[];
}
/** The settings and limits of the standard rule set, for where there is no server. A room's own are in its snapshot (IKI-50-R8). */
export const defaultSettings: Readonly<Settings> = Object.freeze(defaultSettingsOf(standardRules));
export const settingsLimits = settingsLimitsOf(standardRules);

export interface PlayerSummary {
  playerId: string;
  displayName: string;
  seat: number;
  connected: boolean;
  ready: boolean;
  spectator: boolean;
  score: number;
}

export interface SlotDto {
  slotId: string;
  subjectId: string;
  circle: Circle;
  text: string;
  /** The slot asks the opposite question for its circle (IKI-60-R4). */
  anti?: boolean;
}

export interface CardDto {
  cardId: string;
  text: string;
  suggestedCircle: Circle;
  /** The circles the subject placed the card in. Empty while it is not chosen. */
  circles: Circle[];
  /** Empty in every message before Reveal, and after it where authors are not shown (IKI-25-R3). */
  authorId: string;
  /** An anti card: its circles are anti circles, and it belongs to its subject's anti board (IKI-60-R5, IKI-60-R7). */
  anti?: boolean;
}

export interface BoardDto {
  subjectId: string;
  cards: CardDto[];
  submitted: boolean;
}

/** How far one player is in the current phase: slots filled in Writing, cards chosen in Building. */
export interface ProgressDto {
  playerId: string;
  done: number;
  total: number;
  ready: boolean;
}

/** The board being voted on, as one player may see it (IKI-21-R2, IKI-21-R7). */
export interface VotingBoardDto {
  subjectId: string;
  cards: CardDto[];
  boardNumber: number;
  boardCount: number;
  /** How many players have finished voting on this board, and how many are expected to. */
  votersDone: number;
  votersExpected: number;
  /** The receiver's own votes on this board. */
  myVotes: Record<VoteCategory, string | null>;
  /** The cards on this board that the receiver wrote, which they may not vote for. */
  myCardIds: string[];
}

/** How many votes of each category the receiver still has to give across the gallery of a large group (IKI-40-R13). */
export type VotesLeft = Record<VoteCategory, number>;

export interface RevealedCardDto extends CardDto {
  funniestVotes: number;
  accurateVotes: number;
}

/** A board shown to everyone at Reveal (IKI-23-R2). */
export interface RevealedBoardDto {
  subjectId: string;
  cards: RevealedCardDto[];
  boardNumber: number;
  boardCount: number;
}

export interface ScoreRowDto {
  playerId: string;
  rank: number;
  winner: boolean;
  total: number;
  fromChoices: number;
  fromFunniest: number;
  fromAccurate: number;
  /** How many cards the player wrote, and their total for each of them, so that totals can be judged fairly (IKI-40-R23). */
  cardsWritten?: number;
  pointsPerCard?: number;
}

export interface AwardDto {
  cardId: string;
  text: string;
  authorId: string;
  subjectId: string;
  votes: number;
}

export interface ScoresDto {
  leaderboard: ScoreRowDto[];
  awards: Record<VoteCategory, AwardDto[]>;
}

/** The whole room as one player may see it (IKI-16-R5). */
export interface RoomSnapshot {
  roomCode: string;
  version: number;
  phase: Phase;
  /** When the phase ends, in UTC, or null where the phase has no timer. */
  deadline: string | null;
  hostId: string;
  /** The player this snapshot was made for. */
  viewerId: string;
  settings: Settings;
  players: PlayerSummary[];
  progress: ProgressDto[];
  mySlots: SlotDto[];
  myHand: CardDto[];
  /** How many cards of their hand the receiver may choose (IKI-20-R4). */
  choiceLimit: number;
  boards: BoardDto[];
  voting: VotingBoardDto | null;
  reveal: RevealedBoardDto | null;
  scores: ScoresDto | null;
  /**
   * The server's clock when it made the snapshot, in UTC, so that the countdown does not depend on this device's
   * clock (IKI-24-R2). The demo stand-in leaves it out: its clock is this device's.
   */
  serverTime?: string;
  /** The variant of the match being played, or none in the lobby (IKI-40-R1). */
  variant?: Variant | null;
  /** Every board of a large group, to vote on together, and the votes the receiver has left (IKI-40-R13). */
  gallery?: VotingBoardDto[] | null;
  votesLeft?: VotesLeft | null;
  /** True while the host of a large group has paused the reveal (IKI-40-R16). */
  revealPaused?: boolean;
  /** The rule values of the room: the rule set its match was started under, or in the lobby the next one's (IKI-50-R8). */
  rules?: RuleValues | null;
  /** The room's introductions, or none in a room that has never had them on (IKI-57). */
  introduction?: IntroductionDto | null;
}

/** What the server sends. Every event carries the room's version (IKI-16-R6). */
export type RoomEvent = { version: number } & (
  | { type: 'RoomSnapshot'; snapshot: RoomSnapshot }
  | { type: 'PlayerJoined'; player: PlayerSummary }
  | { type: 'PlayerLeft'; playerId: string }
  | { type: 'PlayerConnectionChanged'; player: PlayerSummary }
  | { type: 'HostChanged'; playerId: string }
  | { type: 'SettingsChanged'; settings: Settings }
  | { type: 'PhaseChanged'; phase: Phase; deadline: string | null; variant?: Variant | null }
  | { type: 'SlotsAssigned'; slots: SlotDto[] }
  | { type: 'ProgressChanged'; progress: ProgressDto[] }
  | { type: 'HandDealt'; cards: CardDto[]; choiceLimit: number }
  | { type: 'VotingBoardShown'; board: VotingBoardDto; deadline: string | null }
  | { type: 'VoteProgressChanged'; votersDone: number }
  | { type: 'BoardRevealed'; board: RevealedBoardDto; deadline?: string | null }
  // Sent to one player: every board of a large group, with that player's own votes (IKI-40-R13).
  | { type: 'VotingGalleryShown'; boards: VotingBoardDto[]; votesLeft: VotesLeft; deadline: string | null }
  | { type: 'RevealPauseChanged'; paused: boolean; deadline: string | null }
  | { type: 'CardRemoved'; cardId: string }
  | { type: 'ScoresPublished'; scores: ScoresDto }
  | { type: 'RoomClosed'; reason: string }
  // Sent to one connection only: the same player has opened the room elsewhere, and the seat has moved there (IKI-24-R12).
  | { type: 'ConnectionReplaced'; roomCode: string }
  // The room's introduction questions, and how many each player has answered (IKI-57-R8).
  | { type: 'IntroductionChanged'; questions: QuestionDto[]; answered: AnsweredDto[] }
  // Sent to one author when a match starts: the answers of the players they write about (IKI-57-R11).
  | { type: 'IntroductionsShown'; answers: AnswerDto[] }
);
export type RoomEventType = RoomEvent['type'];

/** The name of every event, as the hub sends them (IKI-16-R2). */
export const roomEventTypes: readonly RoomEventType[] = [
  'RoomSnapshot', 'PlayerJoined', 'PlayerLeft', 'PlayerConnectionChanged', 'HostChanged', 'SettingsChanged', 'PhaseChanged', 'SlotsAssigned',
  'ProgressChanged', 'HandDealt', 'VotingBoardShown', 'VoteProgressChanged', 'BoardRevealed', 'CardRemoved', 'ScoresPublished', 'RoomClosed',
  'ConnectionReplaced', 'VotingGalleryShown', 'RevealPauseChanged', 'IntroductionChanged', 'IntroductionsShown',
];

/**
 * Whether the server can be reached: connected, trying again after a drop, or given up (IKI-15-R3). "replaced"
 * means the same player has opened the room in another tab, which now has the seat (IKI-24-R12).
 */
export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected' | 'replaced';

