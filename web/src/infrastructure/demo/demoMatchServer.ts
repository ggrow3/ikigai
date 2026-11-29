// The demo-mode stand-in for the match hub (IKI-51-R4). It keeps one room in memory, answers the commands of
// IKI-16 through the same typed gateway the real connection will implement (IKI-51-R5), and plays the other
// players itself (IKI-51-R6). It has only as much of the game as is needed to move between screens, and proves
// nothing about the rules (IKI-51-R9): the server is where those are decided.
import type { DemoControls } from '@/application/ports';
import {
  defaultSettings, introductionAnswerMax, phases, settingsLimits, voteCategories,
  type AnswerDto, type AwardDto, type CardDto, type IntroductionDto, type QuestionDto, type CommandResult, type ErrorCode, type Phase, type PlayerSummary, type ProgressDto, type RevealedBoardDto,
  type RoomEvent, type RoomResult, type RoomSnapshot, type ScoresDto, type Settings, type SlotDto, type VoteCategory, type VotingBoardDto,
} from '@/domain/match/contract';
import { checkDisplayName, roomCodeAlphabet, roomCodeLength } from '@/domain/match/joining';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { standardRules } from '@/domain/match/standardRules';
import { allocationFor } from '@/domain/match/variant';
import { CardText } from '@/domain/shared/cardText';
import { circles as circleOrder, isCircle, type Circle } from '@/domain/shared/circle';
import type { RandomSource } from '@/domain/shared/randomSource';
import { sampleAnswers, sampleQuestions } from './sampleIntroductions';
import { sampleAntiTexts, sampleNames, sampleTexts } from './sampleTexts';

/** Runs something later. The real one uses the browser's timers; tests move time by hand. */
export interface Scheduler {
  /** Gives back a function that cancels it. */
  after(ms: number, run: () => void): () => void;
}

export interface DemoOptions {
  random: RandomSource;
  now: () => Date;
  scheduler: Scheduler;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Unversioned = DistributiveOmit<RoomEvent, 'version'>;
interface Slot extends SlotDto { authorId: string }
interface MatchCard { cardId: string; authorId: string; subjectId: string; text: string; suggestedCircle: Circle; circles: Circle[]; anti?: boolean }

interface Room {
  code: string;
  version: number;
  phase: Phase;
  deadline: string | null;
  hostId: string;
  settings: Settings;
  players: PlayerSummary[];
  slots: Slot[];
  cards: MatchCard[];
  ready: Set<string>;
  submitted: Set<string>;
  /** The subjects whose boards are voted on, in seat order, and which of them is being shown. */
  votingOrder: string[];
  votingIndex: number;
  /** For each subject, each voter's choice in each category. */
  votes: Map<string, Map<string, Partial<Record<VoteCategory, string>>>>;
  revealIndex: number;
  scores: ScoresDto | null;
  /** The room's introduction questions, and each player's answers by question (IKI-57). */
  questions: QuestionDto[];
  answers: Map<string, Map<string, string>>;
}

const viewer = 'you';
const maxDemoPlayers = 8;
const minDemoPlayers = 3;
const hostPause = 6000;

const words: Record<ErrorCode, string> = {
  RoomNotFound: 'There is no room with that code.',
  RoomFull: 'That room is full.',
  NameTaken: 'Someone in the room already has that name.',
  NameInvalid: 'A name needs 1 to 20 characters.',
  NotHost: 'Only the host can do that.',
  WrongPhase: 'That cannot be done at this point in the match.',
  NotYourSlot: 'That card is not yours to write.',
  NotYourCard: 'That card was not written about you.',
  TextInvalid: 'A card needs 1 to 80 characters.',
  CircleInvalid: 'That is not one of the four circles.',
  ChoiceLimitReached: 'You have used all your choices.',
  OwnCardVote: 'You cannot vote for a card you wrote.',
  CardNotOnBoard: 'That card is not on this board.',
  TooFewPlayers: 'Demo mode plays the standard game, which needs at least 3 players. Add a simulated player.',
  RateLimited: 'Too many requests. Wait a moment.',
  TryAgain: 'That did not go through. Try again.',
  IntroductionsOff: 'Introductions are turned off in this room.',
};
const done: CommandResult = { ok: true };
const refuse = (errorCode: ErrorCode): { ok: false; errorCode: ErrorCode; message: string } => ({ ok: false, errorCode, message: words[errorCode] });

export class DemoMatchServer implements MatchGateway, DemoControls {
  private readonly listeners = new Set<(event: RoomEvent) => void>();
  private room: Room | null = null;
  /** While true no event is sent: a jump makes many changes and sends one snapshot at the end. */
  private quiet = false;
  /** What the simulated players are still going to do in this phase. */
  private pending: { run: () => void; cancel: () => void }[] = [];
  private cancelDeadline: (() => void) | null = null;
  private nextId = 1;

  constructor(private readonly options: DemoOptions) {}

  onEvent(listener: (event: RoomEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // ---------- Commands (IKI-16) ----------

  async createRoom(displayName: string): Promise<RoomResult> {
    if (checkDisplayName(displayName)) return refuse('NameInvalid');
    const code = Array.from({ length: roomCodeLength }, () => roomCodeAlphabet[this.pick(roomCodeAlphabet.length)]).join('');
    this.open(code, [this.seat(viewer, displayName.trim(), 0)], viewer);
    return { ok: true, roomCode: code };
  }

  /** Joining any code seats the player as a guest in a room run by a simulated host, so a guest's screens can be seen. */
  async joinRoom(roomCode: string, displayName: string): Promise<RoomResult> {
    if (checkDisplayName(displayName)) return refuse('NameInvalid');
    const name = displayName.trim();
    const others = sampleNames.slice(0, 3);
    if (others.some((other) => other.toLowerCase() === name.toLowerCase())) return refuse('NameTaken');
    const players = others.map((other, seat) => this.seat(`bot${seat + 1}`, other, seat));
    this.open(roomCode, [...players, this.seat(viewer, name, players.length)], players[0]!.playerId);
    this.later(hostPause, () => this.beginWriting());
    return { ok: true, roomCode };
  }

  async rejoin(roomCode: string): Promise<CommandResult> {
    if (!this.room || this.room.code !== roomCode) return refuse('RoomNotFound');
    this.send({ type: 'RoomSnapshot', snapshot: this.snapshot() });
    return done;
  }

  async leaveRoom(): Promise<CommandResult> {
    this.stopEverything();
    this.room = null;
    return done;
  }

  async updateSettings(settings: Settings): Promise<CommandResult> {
    return this.command('Lobby', true, (room) => {
      const within = (Object.keys(settingsLimits) as (keyof typeof settingsLimits)[]).every((key) =>
        Number.isInteger(settings[key]) && settings[key] >= settingsLimits[key].min && settings[key] <= settingsLimits[key].max);
      if (!within || typeof settings.showAuthors !== 'boolean' || !['boolean', 'undefined'].includes(typeof settings.introductions)
        || !['boolean', 'undefined'].includes(typeof settings.antiIkigai)) return 'WrongPhase';
      room.settings = { ...settings };
      this.send({ type: 'SettingsChanged', settings: { ...room.settings } });
      if (!settings.introductions) return null;
      // The first time Introductions is turned on the room's questions are chosen, and they stay (IKI-57-R2).
      if (room.questions.length === 0) {
        const chosen = (['biographical', 'interpersonal'] as const).flatMap((kind) => this.shuffled(sampleQuestions.filter((q) => q.kind === kind)).slice(0, 3));
        room.questions = sampleQuestions.filter((q) => chosen.includes(q));
        this.sendIntroduction();
      }
      for (const bot of this.bots()) this.botIntroducesThemselves(bot.playerId);
      return null;
    });
  }

  async removePlayer(playerId: string): Promise<CommandResult> {
    return this.command('Lobby', true, (room) => {
      if (playerId === viewer || !room.players.some((p) => p.playerId === playerId)) return 'WrongPhase';
      room.players = room.players.filter((p) => p.playerId !== playerId);
      room.answers.delete(playerId);
      this.send({ type: 'PlayerLeft', playerId });
      return null;
    });
  }

  async startMatch(): Promise<CommandResult> {
    return this.command('Lobby', true, (room) => {
      if (room.players.length < minDemoPlayers) return 'TooFewPlayers';
      this.beginWriting();
      return null;
    });
  }

  async saveIntroduction(questionId: string, text: string): Promise<CommandResult> {
    return this.command('Lobby', false, (room) => {
      if (!room.settings.introductions) return 'IntroductionsOff';
      const cleaned = text.replace(/\s+/g, ' ').trim();
      if (!room.questions.some((q) => q.questionId === questionId) || cleaned.length > introductionAnswerMax) return 'TextInvalid';
      this.answer(viewer, questionId, cleaned);
      this.sendIntroduction();
      return null;
    });
  }

  async saveSlot(slotId: string, text: string): Promise<CommandResult> {
    return this.command('Writing', false, (room) => {
      const slot = room.slots.find((s) => s.slotId === slotId && s.authorId === viewer);
      if (!slot) return 'NotYourSlot';
      const cleaned = text.replace(/\s+/g, ' ').trim();
      if (cleaned.length > CardText.maxLength) return 'TextInvalid';
      slot.text = cleaned;
      this.sendProgress([viewer]);
      return null;
    });
  }

  async setReady(ready: boolean): Promise<CommandResult> {
    return this.command('Writing', false, (room) => {
      if (ready) room.ready.add(viewer);
      else room.ready.delete(viewer);
      this.sendProgress([viewer]);
      this.moveOnIfAllDone();
      return null;
    });
  }

  async placeCard(cardId: string, circles: readonly Circle[]): Promise<CommandResult> {
    return this.command('Building', false, (room) => {
      if (room.submitted.has(viewer)) return 'WrongPhase';
      const card = room.cards.find((c) => c.cardId === cardId && c.subjectId === viewer);
      if (!card) return 'NotYourCard';
      if (!circles.every(isCircle)) return 'CircleInvalid';
      if (circles.length > 0 && card.circles.length === 0 && this.board(viewer).length >= this.limit(viewer)) return 'ChoiceLimitReached';
      card.circles = circleOrder.filter((c) => circles.includes(c));
      this.sendProgress([viewer]);
      return null;
    });
  }

  async submitBoard(): Promise<CommandResult> {
    return this.command('Building', false, (room) => {
      room.submitted.add(viewer);
      this.sendProgress([viewer]);
      this.moveOnIfAllDone();
      return null;
    });
  }

  async castVote(subjectId: string, category: VoteCategory, cardId: string): Promise<CommandResult> {
    return this.command('Voting', false, (room) => {
      const card = subjectId === room.votingOrder[room.votingIndex] ? this.board(subjectId).find((c) => c.cardId === cardId) : undefined;
      if (!card || !voteCategories.includes(category)) return 'CardNotOnBoard';
      if (card.authorId === viewer) return 'OwnCardVote';
      this.vote(subjectId, viewer, category, cardId);
      this.send({ type: 'VoteProgressChanged', votersDone: this.votersDone(subjectId) });
      this.moveOnIfAllDone();
      return null;
    });
  }

  async nextReveal(): Promise<CommandResult> {
    return this.command('Reveal', true, () => {
      this.revealNext();
      return null;
    });
  }

  async removeCard(cardId: string): Promise<CommandResult> {
    const room = this.room;
    if (!room) return refuse('RoomNotFound');
    if (room.hostId !== viewer) return refuse('NotHost');
    if (room.phase !== 'Voting' && room.phase !== 'Reveal') return refuse('WrongPhase');
    if (!room.cards.some((c) => c.cardId === cardId)) return refuse('CardNotOnBoard');
    this.change(() => {
      room.cards = room.cards.filter((c) => c.cardId !== cardId);
      for (const votes of room.votes.values())
        for (const choice of votes.values())
          for (const category of voteCategories) if (choice[category] === cardId) delete choice[category];
      this.send({ type: 'CardRemoved', cardId });
    });
    return done;
  }

  async playAgain(): Promise<CommandResult> {
    return this.command('Scores', true, () => {
      this.backToLobby();
      this.send({ type: 'RoomSnapshot', snapshot: this.snapshot() });
      return null;
    });
  }

  // ---------- Demo controls (IKI-51-R6, IKI-51-R7) ----------

  addSimulatedPlayer(): void {
    const room = this.room;
    if (!room || room.phase !== 'Lobby' || room.players.length >= maxDemoPlayers) return;
    this.change(() => {
      const bot = this.addBot(room);
      this.send({ type: 'PlayerJoined', player: { ...bot } });
      if (room.settings.introductions) this.botIntroducesThemselves(bot.playerId);
    });
  }

  /** Plays the match forward to a phase at once, with sample data in place of what the player would have done. */
  jumpTo(target: Phase): void {
    const room = this.room;
    if (!room) return;
    const at = (phase: Phase) => phases.indexOf(phase);
    this.quiet = true;
    room.version++;
    if (at(target) < at(room.phase)) this.backToLobby();
    while (at(room.phase) < at(target)) this.finishPhase(room);
    this.quiet = false;
    this.send({ type: 'RoomSnapshot', snapshot: this.snapshot() });
  }

  private finishPhase(room: Room): void {
    const phase = room.phase;
    if (phase === 'Lobby') {
      while (room.players.length < 4) this.addBot(room);
      if (room.settings.introductions)
        for (const bot of this.bots()) for (const question of room.questions) if (!room.answers.get(bot.playerId)?.has(question.questionId)) this.answer(bot.playerId, question.questionId, this.sampleAnswer(question.questionId));
      this.beginWriting();
    } else if (phase === 'Writing') {
      this.botsActNow();
      for (const slot of room.slots.filter((s) => s.authorId === viewer && s.text === '')) slot.text = this.sampleText(slot.circle, slot.anti);
      this.beginBuilding();
    } else if (phase === 'Building') {
      this.botsActNow();
      if (this.board(viewer).length === 0)
        this.hand(viewer).slice(0, this.limit(viewer)).forEach((card, index) => (card.circles = index === 0 ? [...circleOrder] : this.someCircles(card)));
      this.beginVoting();
    } else if (phase === 'Voting') {
      const index = room.votingIndex;
      this.botsActNow();
      if (room.phase !== 'Voting' || room.votingIndex !== index) return;
      const subject = room.votingOrder[index]!;
      const card = this.board(subject).find((c) => c.authorId !== viewer);
      if (card) for (const category of voteCategories) this.vote(subject, viewer, category, card.cardId);
      this.nextBoard();
    } else if (phase === 'Reveal') this.beginScores();
  }

  // ---------- The phases ----------

  private beginWriting(): void {
    const room = this.room!;
    this.stopEverything();
    const perSubject = allocationFor(room.players.length)?.perSubject ?? 1;
    // The circle of a slot is (author seat + subject seat + slot index) modulo 4 (IKI-19-R2).
    room.slots = room.players.flatMap((author) => room.players.filter((p) => p !== author).flatMap((subject) =>
      Array.from({ length: perSubject }, (_, index): Slot => ({
        slotId: this.id('s'), authorId: author.playerId, subjectId: subject.playerId, text: '', circle: circleOrder[(author.seat + subject.seat + index) % 4]!,
        // With Anti-ikigai on, the last half of an author's slots about a subject are anti slots (IKI-60-R3).
        ...(room.settings.antiIkigai && index >= perSubject - Math.floor(perSubject / 2) ? { anti: true } : {}),
      }))));
    room.phase = 'Writing';
    this.setDeadline(room.settings.writingMinutes * 60, () => this.beginBuilding());
    this.send({ type: 'PhaseChanged', phase: 'Writing', deadline: room.deadline });
    this.send({ type: 'SlotsAssigned', slots: this.slotsOf(viewer) });
    // The author is sent the introductions of the players they write about (IKI-57-R11).
    if (room.settings.introductions) this.send({ type: 'IntroductionsShown', answers: this.subjectAnswers() });
    this.sendProgress();
    for (const bot of this.bots())
      this.botActs([
        ...room.slots.filter((s) => s.authorId === bot.playerId).map((slot) => () => {
          slot.text = this.sampleText(slot.circle, slot.anti);
          this.sendProgress([bot.playerId]);
        }),
        () => {
          room.ready.add(bot.playerId);
          this.sendProgress([bot.playerId]);
          this.moveOnIfAllDone();
        },
      ]);
  }

  private beginBuilding(): void {
    const room = this.room!;
    this.stopEverything();
    // Every slot with text becomes a card; each hand is dealt in a random order (IKI-19-R8, IKI-20-R1).
    room.cards = this.shuffled(room.slots.filter((s) => s.text !== '')).map((slot): MatchCard => ({
      cardId: this.id('c'), authorId: slot.authorId, subjectId: slot.subjectId, text: slot.text, suggestedCircle: slot.circle, circles: [], ...(slot.anti ? { anti: true } : {}),
    }));
    room.phase = 'Building';
    room.ready.clear();
    room.submitted = new Set(room.players.filter((p) => this.hand(p.playerId).length === 0).map((p) => p.playerId));
    this.setDeadline(room.settings.buildingMinutes * 60, () => this.beginVoting());
    this.send({ type: 'PhaseChanged', phase: 'Building', deadline: room.deadline });
    this.send({ type: 'HandDealt', cards: this.hand(viewer).map((c) => this.cardDto(c, false)), choiceLimit: this.limit(viewer) });
    this.sendProgress();
    for (const bot of this.bots().filter((b) => !room.submitted.has(b.playerId)))
      this.botActs([
        ...this.hand(bot.playerId).slice(0, this.limit(bot.playerId)).map((card) => () => {
          card.circles = this.someCircles(card);
          this.sendProgress([bot.playerId]);
        }),
        () => {
          room.submitted.add(bot.playerId);
          this.sendProgress([bot.playerId]);
          this.moveOnIfAllDone();
        },
      ]);
  }

  private beginVoting(): void {
    const room = this.room!;
    this.stopEverything();
    room.submitted = new Set(room.players.map((p) => p.playerId));
    room.votes = new Map();
    // Boards are shown one at a time in seat order; a board with no chosen cards is skipped (IKI-21-R1).
    room.votingOrder = room.players.map((p) => p.playerId).filter((id) => this.board(id).length > 0);
    if (room.votingOrder.length === 0) return this.beginReveal();
    room.phase = 'Voting';
    room.votingIndex = -1;
    this.nextBoard();
  }

  private nextBoard(): void {
    const room = this.room!;
    this.stopEverything();
    if (room.votingIndex + 1 >= room.votingOrder.length) return this.beginReveal();
    room.votingIndex++;
    const subject = room.votingOrder[room.votingIndex]!;
    this.setDeadline(room.settings.votingSeconds, () => this.nextBoard());
    if (room.votingIndex === 0) this.send({ type: 'PhaseChanged', phase: 'Voting', deadline: room.deadline });
    this.send({ type: 'VotingBoardShown', board: this.votingBoard(), deadline: room.deadline });
    for (const bot of this.bots().filter((b) => this.expectedVoters(subject).includes(b.playerId)))
      this.botActs([() => {
        const others = this.board(subject).filter((c) => c.authorId !== bot.playerId);
        if (others.length === 0) return;
        for (const category of voteCategories) this.vote(subject, bot.playerId, category, others[this.pick(others.length)]!.cardId);
        this.send({ type: 'VoteProgressChanged', votersDone: this.votersDone(subject) });
        this.moveOnIfAllDone();
      }]);
  }

  private beginReveal(): void {
    const room = this.room!;
    this.stopEverything();
    room.phase = 'Reveal';
    room.deadline = null;
    room.revealIndex = 0;
    this.send({ type: 'PhaseChanged', phase: 'Reveal', deadline: null });
    this.send({ type: 'BoardRevealed', board: this.revealedBoard(0) });
    this.simulatedHostMovesOn();
  }

  private revealNext(): void {
    const room = this.room!;
    this.stopEverything();
    if (room.revealIndex + 1 >= room.players.length) return this.beginScores();
    room.revealIndex++;
    this.send({ type: 'BoardRevealed', board: this.revealedBoard(room.revealIndex) });
    this.simulatedHostMovesOn();
  }

  private beginScores(): void {
    const room = this.room!;
    this.stopEverything();
    room.phase = 'Scores';
    room.deadline = null;
    room.scores = this.score();
    for (const p of room.players) p.score = room.scores.leaderboard.find((row) => row.playerId === p.playerId)?.total ?? 0;
    this.send({ type: 'PhaseChanged', phase: 'Scores', deadline: null });
    this.send({ type: 'ScoresPublished', scores: room.scores });
  }

  private backToLobby(): void {
    const room = this.room!;
    this.stopEverything();
    Object.assign(room, { phase: 'Lobby', deadline: null, slots: [], cards: [], ready: new Set(), submitted: new Set(), votingOrder: [], votingIndex: 0, votes: new Map(), revealIndex: 0, scores: null });
    for (const p of room.players) Object.assign(p, { ready: false, score: 0 });
  }

  /** Moves to the next phase or board as soon as nobody is left to wait for (IKI-14-R5, IKI-21-R8). */
  private moveOnIfAllDone(): void {
    const room = this.room!;
    const everyone = room.players.map((p) => p.playerId);
    if (room.phase === 'Writing' && everyone.every((id) => room.ready.has(id))) this.beginBuilding();
    else if (room.phase === 'Building' && everyone.every((id) => room.submitted.has(id))) this.beginVoting();
    else if (room.phase === 'Voting') {
      const subject = room.votingOrder[room.votingIndex]!;
      if (this.votersDone(subject) >= this.expectedVoters(subject).length) this.nextBoard();
    }
  }

  // ---------- What each player may see ----------

  private snapshot(): RoomSnapshot {
    const room = this.room!;
    const shown = room.phase === 'Scores' ? room.players.length : room.phase === 'Reveal' ? room.revealIndex + 1 : 0;
    return {
      roomCode: room.code, version: room.version, phase: room.phase, deadline: room.deadline, hostId: room.hostId, viewerId: viewer,
      settings: { ...room.settings }, players: room.players.map((p) => ({ ...p })), progress: this.progress(),
      mySlots: this.slotsOf(viewer), myHand: this.hand(viewer).map((c) => this.cardDto(c, false)), choiceLimit: this.limit(viewer),
      boards: room.players.slice(0, shown).map((p, index) => ({ subjectId: p.playerId, cards: this.revealedBoard(index).cards, submitted: true })),
      voting: room.phase === 'Voting' ? this.votingBoard() : null,
      reveal: room.phase === 'Reveal' ? this.revealedBoard(room.revealIndex) : null,
      scores: room.scores, rules: standardRules,
      ...(room.questions.length > 0 ? { introduction: this.introduction() } : {}),
    };
  }

  /** The introductions as the viewer may see them: everyone's counts, their own answers, and in a match the others' (IKI-57-R14). */
  private introduction(): IntroductionDto {
    const room = this.room!;
    return {
      questions: room.questions.map((q) => ({ ...q })),
      answered: room.players.map((p) => ({ playerId: p.playerId, answered: room.answers.get(p.playerId)?.size ?? 0 })),
      myAnswers: this.answersOf(viewer),
      subjectAnswers: room.phase !== 'Lobby' && room.settings.introductions ? this.subjectAnswers() : [],
    };
  }

  private answersOf(playerId: string): AnswerDto[] {
    const room = this.room!;
    return room.questions.flatMap((q) => {
      const text = room.answers.get(playerId)?.get(q.questionId);
      return text ? [{ playerId, questionId: q.questionId, text }] : [];
    });
  }

  /** In the standard game the viewer writes about every other player. */
  private subjectAnswers(): AnswerDto[] {
    return this.bots().flatMap((bot) => this.answersOf(bot.playerId));
  }

  private sendIntroduction(): void {
    const { questions, answered } = this.introduction();
    this.send({ type: 'IntroductionChanged', questions, answered });
  }

  private answer(playerId: string, questionId: string, text: string): void {
    const room = this.room!;
    const given = room.answers.get(playerId) ?? new Map<string, string>();
    if (text === '') given.delete(questionId);
    else given.set(questionId, text);
    room.answers.set(playerId, given);
  }

  private sampleAnswer(questionId: string): string {
    const texts = sampleAnswers[questionId] ?? ['Ask me later'];
    return texts[this.pick(texts.length)]!;
  }

  /** A simulated player answers the questions they have not answered yet, one after another. */
  private botIntroducesThemselves(playerId: string): void {
    const room = this.room!;
    this.botActs(room.questions.filter((q) => !room.answers.get(playerId)?.has(q.questionId)).map((question) => () => {
      if (room.phase !== 'Lobby' || !room.players.some((p) => p.playerId === playerId) || room.answers.get(playerId)?.has(question.questionId)) return;
      this.answer(playerId, question.questionId, this.sampleAnswer(question.questionId));
      this.sendIntroduction();
    }));
  }

  private progress(only?: string[]): ProgressDto[] {
    const room = this.room!;
    const ids = only ?? room.players.map((p) => p.playerId);
    if (room.phase === 'Writing')
      return ids.map((playerId) => {
        const slots = room.slots.filter((s) => s.authorId === playerId);
        return { playerId, done: slots.filter((s) => s.text !== '').length, total: slots.length, ready: room.ready.has(playerId) };
      });
    if (room.phase === 'Building')
      return ids.map((playerId) => ({ playerId, done: this.board(playerId).length, total: this.limit(playerId), ready: room.submitted.has(playerId) }));
    return [];
  }

  private sendProgress(only?: string[]): void {
    this.send({ type: 'ProgressChanged', progress: this.progress(only) });
  }

  private slotsOf(authorId: string): SlotDto[] {
    return this.room!.slots.filter((s) => s.authorId === authorId).map(({ slotId, subjectId, circle, text, anti }) => ({ slotId, subjectId, circle, text, ...(anti ? { anti: true } : {}) }));
  }

  /** The author is sent only at Reveal and after, and only where authors are shown (IKI-25-R3). */
  private cardDto(card: MatchCard, withAuthor: boolean): CardDto {
    return { cardId: card.cardId, text: card.text, suggestedCircle: card.suggestedCircle, circles: [...card.circles], authorId: withAuthor ? card.authorId : '', ...(card.anti ? { anti: true } : {}) };
  }

  private votingBoard(): VotingBoardDto {
    const room = this.room!;
    const subjectId = room.votingOrder[room.votingIndex]!;
    const mine = room.votes.get(subjectId)?.get(viewer) ?? {};
    return {
      subjectId, cards: this.board(subjectId).map((c) => this.cardDto(c, false)), boardNumber: room.votingIndex + 1, boardCount: room.votingOrder.length,
      votersDone: this.votersDone(subjectId), votersExpected: this.expectedVoters(subjectId).length,
      myVotes: { funniest: mine.funniest ?? null, accurate: mine.accurate ?? null },
      myCardIds: this.board(subjectId).filter((c) => c.authorId === viewer).map((c) => c.cardId),
    };
  }

  private revealedBoard(index: number): RevealedBoardDto {
    const room = this.room!;
    const subjectId = room.players[index]!.playerId;
    return {
      subjectId, boardNumber: index + 1, boardCount: room.players.length,
      cards: this.board(subjectId).map((c) => ({
        ...this.cardDto(c, room.settings.showAuthors), funniestVotes: this.votesFor(c, 'funniest'), accurateVotes: this.votesFor(c, 'accurate'),
      })),
    };
  }

  /** Points as in IKI-22, worked out here only so that the scores screen has numbers to show. */
  private score(): ScoresDto {
    const room = this.room!;
    const chosen = room.cards.filter((c) => c.circles.length > 0);
    const rows = room.players.map((p) => {
      const written = chosen.filter((c) => c.authorId === p.playerId);
      const sum = (points: (card: MatchCard) => number) => written.reduce((total, card) => total + points(card), 0);
      const { perCircle, perVote } = standardRules.points;
      const fromChoices = sum((c) => perCircle * c.circles.length);
      const fromFunniest = sum((c) => perVote * this.votesFor(c, 'funniest'));
      const fromAccurate = sum((c) => perVote * this.votesFor(c, 'accurate'));
      return { playerId: p.playerId, total: fromChoices + fromFunniest + fromAccurate, fromChoices, fromFunniest, fromAccurate };
    }).sort((a, b) => b.total - a.total);
    const leaderboard = rows.map((row) => {
      const rank = rows.findIndex((other) => other.total === row.total) + 1;
      return { ...row, rank, winner: rank === 1 };
    });
    const award = (category: VoteCategory): AwardDto[] => {
      const most = Math.max(0, ...chosen.map((c) => this.votesFor(c, category)));
      return most === 0 ? [] : chosen.filter((c) => this.votesFor(c, category) === most).map((c) => ({
        cardId: c.cardId, text: c.text, subjectId: c.subjectId, votes: most, authorId: room.settings.showAuthors ? c.authorId : '',
      }));
    };
    return { leaderboard, awards: { funniest: award('funniest'), accurate: award('accurate') } };
  }

  // ---------- Small helpers ----------

  private hand(subjectId: string): MatchCard[] {
    return this.room!.cards.filter((c) => c.subjectId === subjectId);
  }

  /** The cards a subject chose. */
  private board(subjectId: string): MatchCard[] {
    return this.hand(subjectId).filter((c) => c.circles.length > 0);
  }

  private limit(subjectId: string): number {
    return Math.ceil((this.hand(subjectId).length * this.room!.settings.choicePercent) / 100);
  }

  /** The players who can vote on a board: those who did not write every card on it (IKI-21-R6). */
  private expectedVoters(subjectId: string): string[] {
    const board = this.board(subjectId);
    return this.room!.players.map((p) => p.playerId).filter((id) => board.some((c) => c.authorId !== id));
  }

  private votersDone(subjectId: string): number {
    const votes = this.room!.votes.get(subjectId);
    return this.expectedVoters(subjectId).filter((id) => voteCategories.every((category) => votes?.get(id)?.[category])).length;
  }

  private vote(subjectId: string, voterId: string, category: VoteCategory, cardId: string): void {
    const votes = this.room!.votes.get(subjectId) ?? new Map<string, Partial<Record<VoteCategory, string>>>();
    votes.set(voterId, { ...votes.get(voterId), [category]: cardId });
    this.room!.votes.set(subjectId, votes);
  }

  private votesFor(card: MatchCard, category: VoteCategory): number {
    return [...(this.room!.votes.get(card.subjectId)?.values() ?? [])].filter((choice) => choice[category] === card.cardId).length;
  }

  private bots(): PlayerSummary[] {
    return this.room!.players.filter((p) => p.playerId !== viewer);
  }

  private addBot(room: Room): PlayerSummary {
    const taken = room.players.map((p) => p.displayName.toLowerCase());
    const name = sampleNames.find((n) => !taken.includes(n.toLowerCase())) ?? `Player ${room.players.length + 1}`;
    const bot = this.seat(this.id('bot'), name, Math.max(-1, ...room.players.map((p) => p.seat)) + 1);
    room.players.push(bot);
    return bot;
  }

  private seat(playerId: string, displayName: string, seat: number): PlayerSummary {
    return { playerId, displayName, seat, connected: true, ready: false, spectator: false, score: 0 };
  }

  private open(code: string, players: PlayerSummary[], hostId: string): void {
    this.stopEverything();
    this.room = {
      code, version: 1, phase: 'Lobby', deadline: null, hostId, settings: { ...defaultSettings }, players, slots: [], cards: [],
      ready: new Set(), submitted: new Set(), votingOrder: [], votingIndex: 0, votes: new Map(), revealIndex: 0, scores: null,
      questions: [], answers: new Map(),
    };
    this.send({ type: 'RoomSnapshot', snapshot: this.snapshot() });
  }

  /** The circles a simulated player puts a card in: the suggested one, and sometimes others. */
  private someCircles(card: MatchCard): Circle[] {
    return circleOrder.filter((c) => c === card.suggestedCircle || this.options.random.next() < 0.3);
  }

  private sampleText(circle: Circle, anti = false): string {
    const texts = (anti ? sampleAntiTexts : sampleTexts)[circle];
    return texts[this.pick(texts.length)]!;
  }

  private pick(count: number): number {
    return Math.min(count - 1, Math.floor(this.options.random.next() * count));
  }

  private shuffled<T>(list: readonly T[]): T[] {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.pick(i + 1);
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  }

  private id(prefix: string): string {
    return `${prefix}${this.nextId++}`;
  }

  /** Checks who is asking and when, in the order of IKI-16, then makes the change as one new version. */
  private command(phase: Phase, hostOnly: boolean, run: (room: Room) => ErrorCode | null): CommandResult {
    const room = this.room;
    if (!room) return refuse('RoomNotFound');
    if (hostOnly && room.hostId !== viewer) return refuse('NotHost');
    if (room.phase !== phase) return refuse('WrongPhase');
    const before = room.version;
    room.version++;
    const problem = run(room);
    if (!problem) return done;
    room.version = before;
    return refuse(problem);
  }

  /** Something that happens without a command: it is one new version too. */
  private change(run: () => void): void {
    if (!this.room) return;
    this.room.version++;
    run();
  }

  private send(event: Unversioned): void {
    if (this.quiet || !this.room) return;
    const versioned = { ...event, version: this.room.version } as RoomEvent;
    for (const listener of [...this.listeners]) listener(versioned);
  }

  /** One simulated player does these things one after another, a moment apart. */
  private botActs(actions: (() => void)[]): void {
    let at = 0;
    for (const run of actions) {
      at += 250 + Math.floor(this.options.random.next() * 500);
      const entry = { run, cancel: () => undefined as void };
      entry.cancel = this.options.scheduler.after(at, () => {
        this.pending = this.pending.filter((e) => e !== entry);
        this.change(run);
      });
      this.pending.push(entry);
    }
  }

  /** The simulated players do at once everything they were still going to do. */
  private botsActNow(): void {
    const waiting = this.pending;
    this.pending = [];
    for (const entry of waiting) entry.cancel();
    const room = this.room!;
    const phase = room.phase;
    const board = room.votingIndex;
    for (const entry of waiting) if (room.phase === phase && room.votingIndex === board) entry.run();
  }

  private later(ms: number, run: () => void): void {
    const entry = { run: () => undefined as void, cancel: () => undefined as void };
    entry.cancel = this.options.scheduler.after(ms, () => {
      this.pending = this.pending.filter((e) => e !== entry);
      this.change(run);
    });
    this.pending.push(entry);
  }

  /** Where a simulated player is the host, the reveal moves on by itself. */
  private simulatedHostMovesOn(): void {
    if (this.room!.hostId !== viewer) this.later(hostPause, () => this.revealNext());
  }

  private setDeadline(seconds: number, whenOver: () => void): void {
    const room = this.room!;
    this.cancelDeadline?.();
    room.deadline = new Date(this.options.now().getTime() + seconds * 1000).toISOString();
    this.cancelDeadline = this.options.scheduler.after(seconds * 1000, () => {
      this.cancelDeadline = null;
      this.change(whenOver);
    });
  }

  private stopEverything(): void {
    for (const entry of this.pending) entry.cancel();
    this.pending = [];
    this.cancelDeadline?.();
    this.cancelDeadline = null;
  }
}
