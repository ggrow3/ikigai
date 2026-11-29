// The room as this player may see it: a read model built only from the snapshots and events the server sends
// (IKI-34-R17, IKI-26-R5). It decides no outcome of a match. A view is never changed in place: each event gives
// a new view. The checks it offers only let a player see a problem sooner; the server's answer is the final one
// (IKI-34-R18).
import { circles as circleOrder, isCircle, type Circle } from '../shared/circle';
import type {
  AnswerDto, BoardDto, CardDto, ErrorCode, IntroductionDto, Phase, PlayerSummary, ProgressDto, RevealedBoardDto, RoomEvent, RoomSnapshot, ScoresDto, Settings, SlotDto,
  QuestionDto, VoteCategory, VotesLeft, VotingBoardDto,
} from './contract';
import { introductionAnswerMax } from './contract';
import { fewestPlayers, settingsLimitsOf, type RuleValues, type SettingsLimits } from './ruleValues';
import { standardRules } from './standardRules';
import { allocationFor, type Allocation, type Variant } from './variant';

interface State extends RoomSnapshot {
  closed: string | null;
}

function frozenCopy<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(frozenCopy)) as T;
  if (typeof value === 'object' && value !== null)
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, frozenCopy(inner)]))) as T;
  return value;
}

const inOrder = (chosen: readonly Circle[]) => circleOrder.filter((c) => chosen.includes(c));
const noIntroduction: IntroductionDto = { questions: [], answered: [], myAnswers: [], subjectAnswers: [] };
/** Text as the server cleans it: whitespace collapsed, the ends trimmed. */
const cleaned = (text: string) => text.replace(/\s+/g, ' ').trim();
const without = <T extends CardDto>(cards: readonly T[], cardId: string) => cards.filter((c) => c.cardId !== cardId);

export class RoomView {
  private readonly state: State;

  private constructor(state: State) {
    this.state = frozenCopy({ ...state, players: [...state.players].sort((a, b) => a.seat - b.seat) });
    Object.freeze(this);
  }

  static fromSnapshot(snapshot: RoomSnapshot): RoomView {
    return new RoomView({ ...snapshot, closed: null });
  }

  /**
   * The view after an event. An event is applied when its version is the one this view has, or one more: one
   * command can send several events with the same version (IKI-16-R6, IKI-16-R9). An older event changes nothing
   * (IKI-16-R10). Null means a version was missed, and a fresh snapshot must be asked for (IKI-16-R7).
   */
  apply(event: RoomEvent): RoomView | null {
    if (event.type === 'RoomSnapshot') return RoomView.fromSnapshot(event.snapshot);
    if (event.version < this.state.version) return this;
    if (event.version > this.state.version + 1) return null;
    return new RoomView({ ...this.state, ...this.changeFor(event), version: event.version });
  }

  get code(): string { return this.state.roomCode; }
  get version(): number { return this.state.version; }
  get phase(): Phase { return this.state.phase; }
  /** When the phase ends, in UTC, or null where it has no timer. */
  get deadline(): string | null { return this.state.deadline; }
  get settings(): Readonly<Settings> { return this.state.settings; }
  /** The reason the room closed, or null while it is open. */
  get closed(): string | null { return this.state.closed; }

  /** The seated players, in seat order. */
  get players(): readonly PlayerSummary[] { return this.state.players; }
  /** The player this view is for, or null once they are no longer seated. */
  get me(): PlayerSummary | null { return this.player(this.state.viewerId); }
  get host(): PlayerSummary | null { return this.player(this.state.hostId); }
  get isHost(): boolean { return this.me !== null && this.state.hostId === this.state.viewerId; }

  player(playerId: string): PlayerSummary | null {
    return this.state.players.find((p) => p.playerId === playerId) ?? null;
  }

  nameOf(playerId: string): string {
    return this.player(playerId)?.displayName ?? '';
  }

  /**
   * The rule values of the room, as the server sent them (IKI-50-R8). A stand-in or an older server that sends
   * none is read as playing the standard rule set.
   */
  get rules(): RuleValues { return this.state.rules ?? standardRules; }

  /** The ranges the host may set each setting within, from the room's rule values (IKI-14-R8). */
  get settingsLimits(): SettingsLimits { return settingsLimitsOf(this.rules); }

  /** Whether enough players are connected for the host to start (IKI-18-R4). */
  get canStart(): boolean {
    return this.playing.length >= fewestPlayers(this.rules);
  }

  /** What the number of connected players gives: the variant and the cards each writes and receives (IKI-18-R8). */
  get allocation(): Allocation | null {
    return allocationFor(this.playing.length, this.rules);
  }

  /** Whether half of the cards written in this room are anti cards (IKI-60-R1). */
  get antiIkigaiOn(): boolean { return this.state.settings.antiIkigai ?? false; }

  /** The variant of the match being played, or null in the lobby (IKI-40-R1). */
  get variant(): Variant | null { return this.state.variant ?? null; }

  get progress(): readonly ProgressDto[] { return this.state.progress; }

  progressOf(playerId: string): ProgressDto | null {
    return this.state.progress.find((p) => p.playerId === playerId) ?? null;
  }

  /** Whether the viewer has marked themselves ready in Writing. */
  get amReady(): boolean {
    return this.progressOf(this.state.viewerId)?.ready ?? false;
  }

  /** The viewer's writing slots, grouped by the player each is about, in seat order (IKI-19-R3). */
  get slotsBySubject(): readonly { subject: PlayerSummary; slots: readonly SlotDto[] }[] {
    return this.state.players
      .map((subject) => ({ subject, slots: this.state.mySlots.filter((s) => s.subjectId === subject.playerId) }))
      .filter((group) => group.slots.length > 0);
  }

  /** The cards written about the viewer (IKI-20-R2). */
  get hand(): readonly CardDto[] { return this.state.myHand; }
  get choiceLimit(): number { return this.state.choiceLimit; }
  get chosenCards(): readonly CardDto[] { return this.state.myHand.filter((c) => c.circles.length > 0); }
  get choicesUsed(): number { return this.chosenCards.length; }
  get choicesLeft(): number { return Math.max(0, this.state.choiceLimit - this.choicesUsed); }
  /** Whether the viewer has submitted their board in Building (IKI-20-R7). */
  get boardSubmitted(): boolean {
    return this.state.phase === 'Building' && (this.progressOf(this.state.viewerId)?.ready ?? false);
  }

  /** Why the server would refuse this placement, as far as the client can tell, or null (IKI-20-R5). */
  checkPlace(cardId: string, chosen: readonly Circle[]): ErrorCode | null {
    if (this.state.phase !== 'Building' || this.boardSubmitted) return 'WrongPhase';
    const card = this.state.myHand.find((c) => c.cardId === cardId);
    if (!card) return 'NotYourCard';
    if (!chosen.every(isCircle)) return 'CircleInvalid';
    if (chosen.length > 0 && card.circles.length === 0 && this.choicesLeft === 0) return 'ChoiceLimitReached';
    return null;
  }

  get voting(): VotingBoardDto | null { return this.state.voting; }
  /** Whether the vote is the Duo one: stars on the viewer's own board, in place of the room vote (IKI-40-R8). */
  get votingOwnBoard(): boolean {
    return this.variant === 'Duo' && this.state.voting?.subjectId === this.state.viewerId;
  }
  /** Every board of a large group, to vote on together, or null in the other variants (IKI-40-R13). */
  get gallery(): readonly VotingBoardDto[] | null { return this.state.gallery ?? null; }
  /** How many votes of each category the viewer has left across the gallery. */
  get votesLeft(): Readonly<VotesLeft> | null { return this.state.votesLeft ?? null; }
  /** The board being voted on that holds a card, or null. */
  boardHolding(cardId: string): VotingBoardDto | null {
    const boards = [...(this.state.voting ? [this.state.voting] : []), ...(this.state.gallery ?? [])];
    return boards.find((board) => board.cards.some((c) => c.cardId === cardId)) ?? null;
  }
  /** Whether the viewer wrote every card on the board being voted on, and so has no vote to give (IKI-21-R6). */
  get wroteAllOnBoard(): boolean {
    const board = this.state.voting;
    return board !== null && board.cards.length > 0 && board.cards.every((c) => board.myCardIds.includes(c.cardId));
  }

  /** Why the server would refuse a vote for this card, as far as the client can tell, or null (IKI-21-R5, IKI-21-R9). */
  checkVote(cardId: string): ErrorCode | null {
    if (this.state.phase !== 'Voting' || (!this.state.voting && !this.state.gallery)) return 'WrongPhase';
    const board = this.boardHolding(cardId);
    if (!board) return 'CardNotOnBoard';
    return board.myCardIds.includes(cardId) ? 'OwnCardVote' : null;
  }

  get reveal(): RevealedBoardDto | null { return this.state.reveal; }
  /** True while the host of a large group has paused the reveal (IKI-40-R16). */
  get revealPaused(): boolean { return this.state.revealPaused ?? false; }
  get scores(): ScoresDto | null { return this.state.scores; }
  get winners(): readonly PlayerSummary[] {
    return (this.state.scores?.leaderboard ?? []).filter((row) => row.winner).flatMap((row) => this.player(row.playerId) ?? []);
  }
  /** The cards the viewer chose, once their board has been shown to the room (IKI-23-R5). */
  get myBoard(): readonly CardDto[] {
    return this.state.boards.find((b) => b.subjectId === this.state.viewerId)?.cards ?? [];
  }

  // Introductions (IKI-57).

  /** Whether the host has turned Introductions on (IKI-57-R1). */
  get introductionsOn(): boolean { return this.state.settings.introductions === true; }
  /** The questions the room asks every player, in the order they are shown (IKI-57-R3). */
  get introductionQuestions(): readonly QuestionDto[] { return this.introduction.questions; }
  /** How many of the questions a player has answered (IKI-57-R8). */
  answeredBy(playerId: string): number {
    return this.introduction.answered.find((a) => a.playerId === playerId)?.answered ?? 0;
  }
  /** The viewer's own answer to a question, or nothing. */
  myIntroductionAnswer(questionId: string): string {
    return this.introduction.myAnswers.find((a) => a.questionId === questionId)?.text ?? '';
  }
  /** What a player the viewer writes about answered, with each question, in the order of the questions (IKI-57-R12). */
  introductionOf(subjectId: string): readonly { question: QuestionDto; text: string }[] {
    const theirs = this.introduction.subjectAnswers.filter((a) => a.playerId === subjectId);
    return this.introduction.questions.flatMap((question) => {
      const answer = theirs.find((a) => a.questionId === question.questionId);
      return answer ? [{ question, text: answer.text }] : [];
    });
  }
  /** Why the server would refuse this answer, as far as the client can tell, or null (IKI-57-R6, IKI-57-R9, IKI-57-R10). */
  checkIntroductionAnswer(questionId: string, text: string): ErrorCode | null {
    if (this.state.phase !== 'Lobby') return 'WrongPhase';
    if (!this.introductionsOn) return 'IntroductionsOff';
    if (!this.introduction.questions.some((q) => q.questionId === questionId) || cleaned(text).length > introductionAnswerMax) return 'TextInvalid';
    return null;
  }

  private get introduction(): IntroductionDto { return this.state.introduction ?? noIntroduction; }

  // What the viewer did themselves. The server sends no event back for these, so each is applied here once the
  // server has accepted the command.

  withSlotText(slotId: string, text: string): RoomView {
    return this.with({ mySlots: this.state.mySlots.map((s) => (s.slotId === slotId ? { ...s, text } : s)) });
  }

  withPlacement(cardId: string, chosen: readonly Circle[]): RoomView {
    return this.with({ myHand: this.state.myHand.map((c) => (c.cardId === cardId ? { ...c, circles: inOrder(chosen) } : c)) });
  }

  withVote(category: VoteCategory, cardId: string): RoomView {
    const board = this.state.voting;
    return board ? this.with({ voting: { ...board, myVotes: { ...board.myVotes, [category]: cardId } } }) : this;
  }

  /** The viewer's own answer, and with it their own count. An empty answer takes it back (IKI-57-R7). */
  withIntroductionAnswer(questionId: string, text: string): RoomView {
    const now = cleaned(text);
    const others = this.introduction.myAnswers.filter((a) => a.questionId !== questionId);
    const mine: AnswerDto[] = now === '' ? others : [...others, { playerId: this.state.viewerId, questionId, text: now }];
    const answered = [...this.introduction.answered.filter((a) => a.playerId !== this.state.viewerId), { playerId: this.state.viewerId, answered: mine.length }];
    return this.with({ introduction: { ...this.introduction, myAnswers: mine, answered } });
  }

  private get playing(): PlayerSummary[] {
    return this.state.players.filter((p) => p.connected && !p.spectator);
  }

  private with(change: Partial<State>): RoomView {
    return new RoomView({ ...this.state, ...change });
  }

  private changeFor(event: Exclude<RoomEvent, { type: 'RoomSnapshot' }>): Partial<State> {
    const s = this.state;
    const replaced = (p: PlayerSummary) => [...s.players.filter((other) => other.playerId !== p.playerId), p];
    switch (event.type) {
      case 'PlayerJoined':
      case 'PlayerConnectionChanged':
        return { players: replaced(event.player) };
      case 'PlayerLeft':
        return { players: s.players.filter((p) => p.playerId !== event.playerId) };
      case 'HostChanged':
        return { hostId: event.playerId };
      case 'SettingsChanged':
        return { settings: event.settings };
      case 'PhaseChanged':
        if (event.phase === 'Lobby')
          return {
            phase: 'Lobby', deadline: event.deadline, progress: [], mySlots: [], myHand: [], choiceLimit: 0, boards: [], voting: null, reveal: null, scores: null,
            variant: null, gallery: null, votesLeft: null, revealPaused: false,
            introduction: s.introduction ? { ...s.introduction, subjectAnswers: [] } : s.introduction,
            players: s.players.map((p) => ({ ...p, ready: false, score: 0 })),
          };
        return {
          phase: event.phase, deadline: event.deadline, voting: event.phase === 'Voting' ? s.voting : null, reveal: event.phase === 'Reveal' ? s.reveal : null,
          variant: event.variant ?? s.variant ?? null, gallery: event.phase === 'Voting' ? s.gallery ?? null : null, votesLeft: event.phase === 'Voting' ? s.votesLeft ?? null : null,
          revealPaused: event.phase === 'Reveal' ? s.revealPaused ?? false : false,
        };
      case 'SlotsAssigned':
        return { mySlots: event.slots };
      case 'ProgressChanged':
        return { progress: [...s.progress.filter((p) => !event.progress.some((now) => now.playerId === p.playerId)), ...event.progress] };
      case 'HandDealt':
        return { myHand: event.cards, choiceLimit: event.choiceLimit };
      case 'VotingBoardShown':
        return { voting: event.board, deadline: event.deadline };
      case 'VotingGalleryShown':
        return { gallery: event.boards, votesLeft: event.votesLeft, deadline: event.deadline };
      case 'VoteProgressChanged':
        return {
          voting: s.voting ? { ...s.voting, votersDone: event.votersDone } : null,
          gallery: s.gallery ? s.gallery.map((board) => ({ ...board, votersDone: event.votersDone })) : null,
        };
      case 'BoardRevealed': {
        const board: BoardDto = { subjectId: event.board.subjectId, cards: event.board.cards, submitted: true };
        // In a large group each board comes with the time the next is due (IKI-40-R16).
        return { reveal: event.board, boards: [...s.boards.filter((b) => b.subjectId !== board.subjectId), board], deadline: event.deadline === undefined ? s.deadline : event.deadline };
      }
      case 'RevealPauseChanged':
        return { revealPaused: event.paused, deadline: event.deadline };
      case 'CardRemoved':
        return {
          myHand: without(s.myHand, event.cardId),
          boards: s.boards.map((b) => ({ ...b, cards: without(b.cards, event.cardId) })),
          voting: s.voting ? { ...s.voting, cards: without(s.voting.cards, event.cardId) } : null,
          gallery: s.gallery ? s.gallery.map((board) => ({ ...board, cards: without(board.cards, event.cardId) })) : null,
          reveal: s.reveal ? { ...s.reveal, cards: without(s.reveal.cards, event.cardId) } : null,
        };
      case 'ScoresPublished':
        return {
          scores: event.scores,
          players: s.players.map((p) => ({ ...p, score: event.scores.leaderboard.find((row) => row.playerId === p.playerId)?.total ?? 0 })),
        };
      case 'RoomClosed':
        return { closed: event.reason };
      case 'IntroductionChanged':
        return { introduction: { ...this.introduction, questions: event.questions, answered: event.answered } };
      case 'IntroductionsShown':
        return { introduction: { ...this.introduction, subjectAnswers: event.answers } };
      case 'ConnectionReplaced':
        return {}; // The room is as it was; it is this connection that has lost its seat (IKI-24-R12).
    }
  }
}
