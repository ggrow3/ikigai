// The solo game: one player's deck, kept cards and progress (IKI-34). It is the aggregate root of the Reflection
// context. A game is never changed in place: each method gives back a new game, or a rule violation and no change
// (IKI-34-R4, IKI-34-R7).
import { friendPrompts } from '@/data/friendPrompts';
import { CardText } from '../shared/cardText';
import { circles, isCircle, type Circle } from '../shared/circle';
import { CircleSet } from '../shared/circleSet';
import type { RandomSource } from '../shared/randomSource';
import { Region } from '../shared/region';
import { buildDeck, gameModes, shuffle, type DeckItem, type GameMode } from './deckBuilder';

/** Where a kept card came from. */
export type CardSource = 'deck' | 'prompt' | 'own' | 'friend';
const cardSources: readonly CardSource[] = ['deck', 'prompt', 'own', 'friend'];

/** A card the player has kept. */
export interface SoloCard {
  readonly id: number;
  readonly text: CardText;
  readonly source: CardSource;
  readonly circles: CircleSet;
  readonly region: Region;
}

/**
 * Where the game is. `play` is the table. The other four are the steps of a friend round (IKI-7): the device is
 * handed over, the friend answers, it is handed back, and the player reviews what the friend wrote.
 */
export type Phase = 'play' | 'handover' | 'friend' | 'handback' | 'review';
const phases: readonly Phase[] = ['play', 'handover', 'friend', 'handback', 'review'];

/** A question a friend is asked about the player, and the circle it is about. */
export interface FriendQuestion {
  readonly circle: Circle;
  readonly text: string;
}

/** An answer a friend wrote, waiting for the player to keep or discard it. */
export interface PendingCard {
  readonly circle: Circle;
  readonly text: string;
  /** The question that produced it. */
  readonly prompt: string;
}

/** One keep, discard or skip: the card it stored, if any, and whether it moved the deck on (IKI-6-R1). */
interface HistoryEntry {
  readonly id: number | null;
  readonly adv: boolean;
}

/** How many questions a friend is asked in one friend round (IKI-7-R1). */
export const friendRoundQuestions = 5;
const maxHistory = 500;
const maxFriendItems = 20;

/** Why a method refused to change the game. */
export type RuleViolation =
  | 'NoCardOnTable' | 'CircleInvalid' | 'NotADeckCard' | 'NotAPromptCard' | 'TextInvalid' | 'NothingToUndo' | 'WrongPhase';

export type SoloResult = { ok: true; game: SoloGame } | { ok: false; code: RuleViolation };

/** A game as it is saved. The shape is the one the prototype saved (IKI-11). */
export interface SoloSnapshot {
  v: 1;
  phase: Phase;
  mode: GameMode;
  deck: DeckItem[];
  pos: number;
  cards: { id: number; text: string; source: CardSource; circles: Circle[] }[];
  history: { id: number | null; adv: boolean }[];
  friendQueue: { circle: Circle; text: string }[];
  pending: { circle: Circle; text: string; prompt: string }[];
  nextId: number;
}

interface State {
  readonly mode: GameMode;
  readonly deck: readonly DeckItem[];
  readonly position: number;
  readonly cards: readonly SoloCard[];
  readonly nextId: number;
  readonly phase: Phase;
  readonly history: readonly HistoryEntry[];
  readonly friendQueue: readonly FriendQuestion[];
  readonly pending: readonly PendingCard[];
}

const refuse = (code: RuleViolation): SoloResult => ({ ok: false, code });

export class SoloGame {
  readonly mode: GameMode;
  /** The dealt deck. Its order is fixed for the whole game (IKI-3-R4). */
  readonly deck: readonly DeckItem[];
  /** How many cards have been kept, discarded or skipped. */
  readonly position: number;
  readonly cards: readonly SoloCard[];
  readonly phase: Phase;
  /** The questions the friend has still to be asked. The first is the one on the screen. */
  readonly friendQueue: readonly FriendQuestion[];
  /** The friend's answers still to be reviewed. The first is the one on the screen. */
  readonly pending: readonly PendingCard[];
  private readonly nextId: number;
  private readonly history: readonly HistoryEntry[];

  private constructor(state: State) {
    this.mode = state.mode;
    this.deck = state.deck;
    this.position = state.position;
    this.cards = Object.freeze([...state.cards]);
    this.phase = state.phase;
    this.friendQueue = Object.freeze(state.friendQueue.map((q) => Object.freeze({ ...q })));
    this.pending = Object.freeze(state.pending.map((p) => Object.freeze({ ...p })));
    this.nextId = state.nextId;
    this.history = Object.freeze(state.history.map((h) => Object.freeze({ ...h })));
    Object.freeze(this);
  }

  /** Starts a new game: builds and shuffles the deck for the mode (IKI-2-R4). */
  static start(mode: GameMode, random: RandomSource): SoloGame {
    return SoloGame.withDeck(mode, buildDeck(mode, random));
  }

  /** A new game on a deck that has already been dealt. */
  static withDeck(mode: GameMode, deck: readonly DeckItem[]): SoloGame {
    return new SoloGame({
      mode, deck: Object.freeze(deck.map((item) => Object.freeze({ ...item }))), position: 0, cards: [], nextId: 1,
      phase: 'play', history: [], friendQueue: [], pending: [],
    });
  }

  get total(): number {
    return this.deck.length;
  }

  /** The card on the table, or null once the deck is finished. */
  get current(): DeckItem | null {
    return this.deck[this.position] ?? null;
  }

  get isDeckFinished(): boolean {
    return this.position >= this.deck.length;
  }

  /** Whether there is a keep, discard or skip to step back from (IKI-6-R3). */
  get canUndo(): boolean {
    return this.history.length > 0;
  }

  /** How many kept cards are in each circle. A card counts once for every circle it is in (IKI-3-R5). */
  get keptIn(): Record<Circle, number> {
    return Object.fromEntries(circles.map((c) => [c, this.cards.filter((card) => card.circles.contains(c)).length])) as Record<Circle, number>;
  }

  /** Keeps the deck card on the table in the circles chosen, and deals the next card (IKI-4-R4). */
  keepCurrent(chosen: readonly Circle[]): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    const item = this.current;
    if (!item) return refuse('NoCardOnTable');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (item.kind !== 'deck') return refuse('NotADeckCard');
    return this.store(item.text, 'deck', chosen, true);
  }

  /** Keeps the player's answer to the prompt card on the table as a card, and deals the next card (IKI-5-R3). */
  answerPrompt(text: string, chosen: readonly Circle[]): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    const item = this.current;
    if (!item) return refuse('NoCardOnTable');
    if (item.kind !== 'prompt') return refuse('NotAPromptCard');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    return this.store(text, 'prompt', chosen, true);
  }

  /** Keeps a card the player wrote. The card on the table stays where it is (IKI-5-R5, IKI-5-R6). */
  keepOwn(text: string, chosen: readonly Circle[]): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    return this.store(text, 'own', chosen, false);
  }

  /** Discards the card on the table, or skips a prompt, and deals the next card (IKI-4-R5, IKI-5-R4). */
  discardCurrent(): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    if (!this.current) return refuse('NoCardOnTable');
    return this.next({ position: this.position + 1, history: remember(this.history, { id: null, adv: true }) });
  }

  /** Steps back from the most recent keep, discard or skip (IKI-6-R2). */
  undo(): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    const last = this.history[this.history.length - 1];
    if (!last) return refuse('NothingToUndo');
    return this.next({
      history: this.history.slice(0, -1),
      cards: last.id === null ? this.cards : this.cards.filter((card) => card.id !== last.id),
      position: last.adv && this.position > 0 ? this.position - 1 : this.position,
    });
  }

  /** Picks the questions for a friend and asks for the device to be handed over (IKI-7-R1). */
  startFriendRound(random: RandomSource): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    return this.next({ phase: 'handover', friendQueue: shuffle(friendPrompts, random).slice(0, friendRoundQuestions), pending: [] });
  }

  cancelFriendRound(): SoloResult {
    if (this.phase !== 'handover') return refuse('WrongPhase');
    return this.next({ phase: 'play', friendQueue: [] });
  }

  beginFriendAnswers(): SoloResult {
    if (this.phase !== 'handover') return refuse('WrongPhase');
    return this.next({ phase: 'friend' });
  }

  /** Holds the friend's answer to the question on the screen as a pending card (IKI-7-R3). */
  addFriendAnswer(text: string): SoloResult {
    const question = this.friendQueue[0];
    if (this.phase !== 'friend' || !question) return refuse('WrongPhase');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    const answer = { circle: question.circle, text: CardText.create(text).value, prompt: question.text };
    return this.afterQuestion([...this.pending, answer]);
  }

  /** Moves to the next question and stores nothing for this one (IKI-7-R4). */
  skipFriendQuestion(): SoloResult {
    if (this.phase !== 'friend') return refuse('WrongPhase');
    return this.afterQuestion(this.pending);
  }

  /** Ends the friend's turn. The questions left are dropped (IKI-7-R4 to IKI-7-R6). */
  endFriendTurn(): SoloResult {
    if (this.phase !== 'friend') return refuse('WrongPhase');
    return this.next({ phase: this.pending.length > 0 ? 'handback' : 'play', friendQueue: [] });
  }

  beginReview(): SoloResult {
    if (this.phase !== 'handback') return refuse('WrongPhase');
    return this.next({ phase: 'review' });
  }

  /** Keeps the friend's card on the screen in the circles the player chose (IKI-7-R8). It is not in the undo history. */
  keepReviewed(chosen: readonly Circle[]): SoloResult {
    const card = this.pending[0];
    if (this.phase !== 'review' || !card) return refuse('WrongPhase');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    return this.afterReview([...this.cards, soloCard(this.nextId, card.text, 'friend', chosen)], this.nextId + 1);
  }

  discardReviewed(): SoloResult {
    if (this.phase !== 'review') return refuse('WrongPhase');
    return this.afterReview(this.cards, this.nextId);
  }

  /**
   * Adds cards a player chose in a multiplayer match, as cards from a friend (IKI-23-R6). They are not in the undo
   * history. If one card is not valid, none is added.
   */
  addFriendCards(cards: readonly { text: string; circles: readonly Circle[] }[]): SoloResult {
    if (!cards.every((card) => validCircles(card.circles))) return refuse('CircleInvalid');
    if (!cards.every((card) => CardText.isValid(card.text))) return refuse('TextInvalid');
    return this.next({
      cards: [...this.cards, ...cards.map((card, index) => soloCard(this.nextId + index, card.text, 'friend', card.circles))],
      nextId: this.nextId + cards.length,
    });
  }

  toSnapshot(): SoloSnapshot {
    return {
      v: 1,
      phase: this.phase,
      mode: this.mode,
      deck: this.deck.map((item) => ({ ...item })),
      pos: this.position,
      cards: this.cards.map((c) => ({ id: c.id, text: c.text.value, source: c.source, circles: [...c.circles.circles] })),
      history: this.history.map((h) => ({ ...h })),
      friendQueue: this.friendQueue.map((q) => ({ ...q })),
      pending: this.pending.map((p) => ({ ...p })),
      nextId: this.nextId,
    };
  }

  /** Reads a saved game back. Gives null for anything that is not a valid saved game (IKI-2-R6). */
  static restore(saved: unknown): SoloGame | null {
    try {
      if (!isRecord(saved) || saved.v !== 1) return null;
      if (saved.mode !== 'quick' && saved.mode !== 'full') return null;
      if (!Array.isArray(saved.deck) || saved.deck.length === 0 || saved.deck.length > gameModes.full.total) return null;
      const deck = saved.deck.map(readDeckItem);
      if (!Number.isInteger(saved.pos) || (saved.pos as number) < 0 || (saved.pos as number) > deck.length) return null;
      if (!Array.isArray(saved.cards)) return null;
      const cards = saved.cards.map((raw) => {
        if (!isRecord(raw) || !Number.isInteger(raw.id) || (raw.id as number) < 1) throw new RangeError('id');
        if (!cardSources.includes(raw.source as CardSource) || !Array.isArray(raw.circles)) throw new RangeError('source');
        return soloCard(raw.id as number, raw.text as string, raw.source as CardSource, raw.circles as Circle[]);
      });
      const ids = cards.map((c) => c.id);
      if (new Set(ids).size !== ids.length) return null;
      if (!Number.isInteger(saved.nextId) || (saved.nextId as number) <= Math.max(0, ...ids)) return null;

      // The history and the friend round are read leniently, as the prototype read them: what cannot be right is
      // dropped, and the phase falls back to the nearest one that can be right.
      const history = list(saved.history).slice(-maxHistory).flatMap((raw): HistoryEntry[] =>
        isRecord(raw) && typeof raw.adv === 'boolean' && (raw.id === null || ids.includes(raw.id as number)) ? [{ id: raw.id as number | null, adv: raw.adv }] : []);
      const friendQueue = list(saved.friendQueue).slice(0, maxFriendItems).flatMap((raw): FriendQuestion[] =>
        isRecord(raw) && isCircle(raw.circle) && CardText.isValid(raw.text as string) ? [{ circle: raw.circle, text: raw.text as string }] : []);
      const pending = list(saved.pending).slice(0, maxFriendItems).flatMap((raw): PendingCard[] =>
        isRecord(raw) && isCircle(raw.circle) && CardText.isValid(raw.text as string)
          ? [{ circle: raw.circle, text: CardText.create(raw.text as string).value, prompt: typeof raw.prompt === 'string' ? raw.prompt : '' }] : []);
      let phase: Phase = phases.includes(saved.phase as Phase) ? (saved.phase as Phase) : 'play';
      if ((phase === 'handover' || phase === 'friend') && friendQueue.length === 0) phase = phase === 'friend' && pending.length > 0 ? 'handback' : 'play';
      if ((phase === 'handback' || phase === 'review') && pending.length === 0) phase = 'play';
      const inFriendTurn = phase === 'handover' || phase === 'friend';

      return new SoloGame({
        mode: saved.mode, deck: Object.freeze(deck), position: saved.pos as number, cards, nextId: saved.nextId as number,
        phase, history, friendQueue: inFriendTurn ? friendQueue : [], pending: phase === 'play' || phase === 'handover' ? [] : pending,
      });
    } catch {
      return null;
    }
  }

  private state(): State {
    return {
      mode: this.mode, deck: this.deck, position: this.position, cards: this.cards, nextId: this.nextId,
      phase: this.phase, history: this.history, friendQueue: this.friendQueue, pending: this.pending,
    };
  }

  private next(change: Partial<State>): SoloResult {
    return { ok: true, game: new SoloGame({ ...this.state(), ...change }) };
  }

  /** Adds a card and remembers it in the history. */
  private store(text: string, source: CardSource, chosen: readonly Circle[], dealsNext: boolean): SoloResult {
    return this.next({
      cards: [...this.cards, soloCard(this.nextId, text, source, chosen)],
      nextId: this.nextId + 1,
      position: dealsNext ? this.position + 1 : this.position,
      history: remember(this.history, { id: this.nextId, adv: dealsNext }),
    });
  }

  /** Moves past the question on the screen. After the last one the friend's turn ends (IKI-7-R5, IKI-7-R6). */
  private afterQuestion(pending: readonly PendingCard[]): SoloResult {
    const friendQueue = this.friendQueue.slice(1);
    if (friendQueue.length > 0) return this.next({ friendQueue, pending });
    return this.next({ phase: pending.length > 0 ? 'handback' : 'play', friendQueue: [], pending });
  }

  /** Moves past the card being reviewed. After the last one play goes on (IKI-7-R9). */
  private afterReview(cards: readonly SoloCard[], nextId: number): SoloResult {
    const pending = this.pending.slice(1);
    return this.next({ cards, nextId, pending, phase: pending.length > 0 ? 'review' : 'play' });
  }
}

/** Makes a kept card. Fails if the text or the circles are not valid. */
export function soloCard(id: number, text: string, source: CardSource, chosen: readonly Circle[]): SoloCard {
  const set = CircleSet.of(chosen);
  return Object.freeze({ id, text: CardText.create(text), source, circles: set, region: Region.from(set) });
}

function validCircles(chosen: readonly Circle[]): boolean {
  return chosen.length > 0 && chosen.every(isCircle);
}

function remember(history: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [...history, entry].slice(-maxHistory);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function readDeckItem(raw: unknown): DeckItem {
  if (!isRecord(raw) || typeof raw.text !== 'string' || raw.text.length === 0) throw new RangeError('deck item');
  if (raw.kind === 'deck') return Object.freeze({ kind: 'deck', text: raw.text });
  if (raw.kind === 'prompt' && isCircle(raw.circle)) return Object.freeze({ kind: 'prompt', circle: raw.circle, text: raw.text });
  throw new RangeError('deck item kind');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
