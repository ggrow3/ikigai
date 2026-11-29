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
import { Voyage, type VoyageResult, type VoyageSnapshot, type VoyageViolation } from './voyage';

/** How a solo game is played: Quick or Full, which are Classic sort (IKI-2-R2), or as a voyage (IKI-62). */
export type SoloMode = GameMode | 'voyage';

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
  /** The entry is the choice of a duel, not a keep or a discard (IKI-54-R6). */
  readonly duel?: true;
  /** The card of a duel that was on the table when it was kept or discarded: 0 the first, 1 the second. */
  readonly pick?: DuelPick;
  /** The entry is the decision on the second-look card, which is at this place in the deck (IKI-54-R8). */
  readonly look?: number;
}

/** Which card of a duel: 0 the first, 1 the second. */
export type DuelPick = 0 | 1;

/** How many questions a friend is asked in one friend round (IKI-7-R1). */
export const friendRoundQuestions = 5;
/** How many cards may stay in all four circles after the final cut (IKI-54-R10). */
export const finalCutLimit = 3;
const maxHistory = 500;
const maxFriendItems = 20;

/** Why a method refused to change the game. */
export type RuleViolation =
  | 'NoCardOnTable' | 'CircleInvalid' | 'NotADeckCard' | 'NotAPromptCard' | 'TextInvalid' | 'NothingToUndo' | 'WrongPhase'
  | 'NoDuelOnTable' | 'NoSecondLook' | 'FinalCutNotNeeded' | FinalCutMissing | 'NotOnVoyage' | VoyageViolation;

/** What the final cut still lacks: 3 cards to stay, or a circle for a card that does not stay (IKI-54-R12). */
export type FinalCutMissing = 'ChooseThree' | 'ChooseCircle';

export type SoloResult = { ok: true; game: SoloGame } | { ok: false; code: RuleViolation };

/** A game as it is saved. The shape is the one the prototype saved (IKI-11). */
export interface SoloSnapshot {
  v: 1;
  phase: Phase;
  mode: SoloMode;
  deck: DeckItem[];
  pos: number;
  cards: { id: number; text: string; source: CardSource; circles: Circle[] }[];
  history: { id: number | null; adv: boolean; duel?: true; pick?: DuelPick; look?: number }[];
  friendQueue: { circle: Circle; text: string }[];
  pending: { circle: Circle; text: string; prompt: string }[];
  nextId: number;
  /** The card of the duel on the table that the player chose and is now sorting (IKI-54). Left out when none. */
  pick?: DuelPick;
  /** The place in the deck of the second-look card on the table. Left out when none. */
  look?: number;
  /** The second look has been used. Left out until then (IKI-54-R9). */
  lookDone?: true;
  /** The voyage, in a game of the mode `voyage`. Its dock is the deck (IKI-62-R30). */
  voyage?: VoyageSnapshot;
}

interface State {
  readonly mode: SoloMode;
  readonly voyage: Voyage | null;
  readonly deck: readonly DeckItem[];
  readonly position: number;
  readonly cards: readonly SoloCard[];
  readonly nextId: number;
  readonly phase: Phase;
  readonly history: readonly HistoryEntry[];
  readonly friendQueue: readonly FriendQuestion[];
  readonly pending: readonly PendingCard[];
  readonly pick: DuelPick | null;
  readonly look: number | null;
  readonly lookDone: boolean;
}

const refuse = (code: RuleViolation): SoloResult => ({ ok: false, code });

export class SoloGame {
  readonly mode: SoloMode;
  /** The voyage, when the game is played as one (IKI-62). Otherwise null. */
  readonly voyage: Voyage | null;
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
  /** The card of the duel on the table that was chosen and is being sorted, or null (IKI-54-R4). */
  private readonly pick: DuelPick | null;
  /** The place in the deck of the second-look card on the table, or null (IKI-54-R7). */
  private readonly look: number | null;
  private readonly lookDone: boolean;

  private constructor(state: State) {
    this.pick = state.pick;
    this.look = state.look;
    this.lookDone = state.lookDone;
    this.mode = state.mode;
    this.voyage = state.voyage;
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
      mode, voyage: null, deck: Object.freeze(deck.map((item) => Object.freeze({ ...item }))), position: 0, cards: [], nextId: 1,
      phase: 'play', history: [], friendQueue: [], pending: [], pick: null, look: null, lookDone: false,
    });
  }

  /** Starts a new voyage: 20 deck cards on the dock, and nothing aboard (IKI-62-R2). */
  static startVoyage(random: RandomSource): SoloGame {
    return SoloGame.withVoyage(Voyage.start(random));
  }

  /** A new game on a voyage that has already been laid out. The dock is the game's deck. */
  static withVoyage(voyage: Voyage): SoloGame {
    return new SoloGame({
      mode: 'voyage', voyage, deck: Object.freeze(voyage.dock.map((text) => Object.freeze({ kind: 'deck' as const, text }))), position: 0, cards: [], nextId: 1,
      phase: 'play', history: [], friendQueue: [], pending: [], pick: null, look: null, lookDone: false,
    });
  }

  get total(): number {
    return this.deck.length;
  }

  /**
   * The card on the table, or null once the deck is finished. After a duel is decided it is the chosen card, and
   * during a second look it is the card that came back (IKI-54).
   */
  get current(): DeckItem | null {
    if (this.voyage) return null;
    if (this.look !== null) return this.deck[this.look] ?? null;
    return this.deck[this.position + (this.pick ?? 0)] ?? null;
  }

  /** The two cards of the duel on the table, or null when the card on the table is not an undecided duel (IKI-54-R3). */
  get duel(): readonly [DeckItem, DeckItem] | null {
    if (this.voyage || this.look !== null || this.pick !== null || !isDuelAt(this.deck, this.position)) return null;
    return [this.deck[this.position]!, this.deck[this.position + 1]!];
  }

  /** The discarded card that is back on the table for a second look, or null (IKI-54-R7). */
  get secondLook(): DeckItem | null {
    return this.look === null ? null : this.deck[this.look] ?? null;
  }

  /** Whether the deck is finished and a second look is still to be offered (IKI-54-R7, IKI-54-R9). */
  get secondLookDue(): boolean {
    return this.atTable && this.isDeckFinished && this.look === null && !this.lookDone && this.discarded().length > 0;
  }

  /** The cards in all four circles, when there are more than may stay; otherwise none (IKI-54-R10, IKI-54-R11). */
  get finalCutCards(): readonly SoloCard[] {
    const centre = this.cards.filter(inAllCircles);
    return centre.length > finalCutLimit ? centre : [];
  }

  get needsFinalCut(): boolean {
    return this.finalCutCards.length > 0;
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

  /**
   * Changes the voyage. When the voyage arrives, each card aboard that is in at least one circle becomes a kept card
   * (IKI-62-R21). A game that is not on a voyage refuses.
   */
  sail(change: (voyage: Voyage) => VoyageResult): SoloResult {
    if (!this.voyage) return refuse('NotOnVoyage');
    const result = change(this.voyage);
    if (!result.ok) return refuse(result.code);
    const landed = this.voyage.stage !== 'arrived' && result.voyage.stage === 'arrived' ? result.voyage.aboard.filter((card) => card.circles.length > 0) : [];
    return this.next({
      voyage: result.voyage,
      cards: [...this.cards, ...landed.map((card, index) => soloCard(this.nextId + index, card.text, card.own ? 'own' : 'deck', card.circles))],
      nextId: this.nextId + landed.length,
    });
  }

  /** Keeps the deck card on the table in the circles chosen, and deals the next card (IKI-4-R4). */
  keepCurrent(chosen: readonly Circle[]): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
    const item = this.current;
    if (!item) return refuse('NoCardOnTable');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (item.kind !== 'deck') return refuse('NotADeckCard');
    if (this.look !== null) {
      // The second-look card is kept where the deck stands: the deck is already finished (IKI-54-R8).
      return this.next({
        cards: [...this.cards, soloCard(this.nextId, item.text, 'deck', chosen)], nextId: this.nextId + 1,
        history: remember(this.history, { id: this.nextId, adv: false, look: this.look }), look: null, lookDone: true,
      });
    }
    return this.store(item.text, 'deck', chosen, true);
  }

  /**
   * Chooses one card of the duel on the table. The other card is discarded, and the chosen card is on the table to
   * be sorted (IKI-54-R4).
   */
  chooseDuel(pick: DuelPick): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
    if (!this.duel || (pick !== 0 && pick !== 1)) return refuse('NoDuelOnTable');
    return this.next({ pick, history: remember(this.history, { id: null, adv: false, duel: true }) });
  }

  /** Puts one discarded deck card, chosen at random, back on the table once the deck is finished (IKI-54-R7). */
  dealSecondLook(random: RandomSource): SoloResult {
    if (!this.secondLookDue) return refuse('NoSecondLook');
    const discarded = this.discarded();
    return this.next({ look: discarded[Math.floor(random.next() * discarded.length)]! });
  }

  /** What a final cut with these choices still lacks, or null when it can be confirmed (IKI-54-R12). */
  finalCutMissing(stays: readonly number[], least: Readonly<Record<number, Circle>>): FinalCutMissing | null {
    const centre = this.finalCutCards.map((card) => card.id);
    if (stays.length !== finalCutLimit || new Set(stays).size !== stays.length || !stays.every((id) => centre.includes(id))) return 'ChooseThree';
    return centre.every((id) => stays.includes(id) || isCircle(least[id])) ? null : 'ChooseCircle';
  }

  /**
   * Makes the final cut: the cards named stay in all four circles, and each other card that was there loses the
   * circle chosen for it (IKI-54-R13). It is not in the undo history.
   */
  confirmFinalCut(stays: readonly number[], least: Readonly<Record<number, Circle>>): SoloResult {
    if (!this.needsFinalCut) return refuse('FinalCutNotNeeded');
    const missing = this.finalCutMissing(stays, least);
    if (missing) return refuse(missing);
    return this.next({
      cards: this.cards.map((card) => (!inAllCircles(card) || stays.includes(card.id)
        ? card : soloCard(card.id, card.text.value, card.source, circles.filter((circle) => circle !== least[card.id])))),
    });
  }

  /** Keeps the player's answer to the prompt card on the table as a card, and deals the next card (IKI-5-R3). */
  answerPrompt(text: string, chosen: readonly Circle[]): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
    const item = this.current;
    if (!item) return refuse('NoCardOnTable');
    if (item.kind !== 'prompt') return refuse('NotAPromptCard');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    return this.store(text, 'prompt', chosen, true);
  }

  /** Keeps a card the player wrote. The card on the table stays where it is (IKI-5-R5, IKI-5-R6). */
  keepOwn(text: string, chosen: readonly Circle[]): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    return this.store(text, 'own', chosen, false);
  }

  /** Discards the card on the table, or skips a prompt, and deals the next card (IKI-4-R5, IKI-5-R4). */
  discardCurrent(): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
    if (!this.current) return refuse('NoCardOnTable');
    if (this.look !== null) return this.next({ history: remember(this.history, { id: null, adv: false, look: this.look }), look: null, lookDone: true });
    return this.next({ ...this.dealt(), history: remember(this.history, this.entry(null, true)) });
  }

  /** Steps back from the most recent keep, discard or skip (IKI-6-R2). */
  undo(): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
    const last = this.history[this.history.length - 1];
    if (!last) return refuse('NothingToUndo');
    const history = this.history.slice(0, -1);
    const cards = last.id === null ? this.cards : this.cards.filter((card) => card.id !== last.id);
    // The second-look decision: the same card is back on the table (IKI-54-R8).
    if (last.look !== undefined) return this.next({ history, cards, look: last.look, lookDone: false });
    // The choice of a duel: both cards are back on the table (IKI-54-R6).
    if (last.duel) return this.next({ history, pick: null });
    if (!last.adv) return this.next({ history, cards });
    // A card that moved the deck on. After a duel it moved past two cards, and the chosen card is back on the table.
    // A second look that was on offer is taken away with the card before it.
    const step = last.pick === undefined ? 1 : 2;
    return this.next({ history, cards, position: Math.max(0, this.position - step), pick: last.pick ?? null, look: null });
  }

  /** Picks the questions for a friend and asks for the device to be handed over (IKI-7-R1). */
  startFriendRound(random: RandomSource): SoloResult {
    if (!this.atTable) return refuse('WrongPhase');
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
      ...(this.pick !== null ? { pick: this.pick } : {}),
      ...(this.look !== null ? { look: this.look } : {}),
      ...(this.lookDone ? { lookDone: true as const } : {}),
      ...(this.voyage ? { voyage: this.voyage.toSnapshot() } : {}),
    };
  }

  /** Reads a saved game back. Gives null for anything that is not a valid saved game (IKI-2-R6). */
  static restore(saved: unknown): SoloGame | null {
    try {
      if (!isRecord(saved) || saved.v !== 1) return null;
      if (saved.mode !== 'quick' && saved.mode !== 'full' && saved.mode !== 'voyage') return null;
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

      // A voyage has no table, so nothing of the table is read back: no history, friend round, duel or second look
      // (IKI-62-R33). Without its voyage it is not a saved game (IKI-62-R32).
      if (saved.mode === 'voyage') {
        const voyage = Voyage.restore(saved.voyage, deck.filter((item) => item.kind === 'deck').map((item) => item.text));
        if (!voyage) return null;
        return new SoloGame({
          mode: 'voyage', voyage, deck: Object.freeze(deck), position: 0, cards, nextId: saved.nextId as number,
          phase: 'play', history: [], friendQueue: [], pending: [], pick: null, look: null, lookDone: false,
        });
      }

      // The history and the friend round are read leniently, as the prototype read them: what cannot be right is
      // dropped, and the phase falls back to the nearest one that can be right.
      const history = list(saved.history).slice(-maxHistory).flatMap((raw): HistoryEntry[] =>
        isRecord(raw) && typeof raw.adv === 'boolean' && (raw.id === null || ids.includes(raw.id as number)) ? [{
          id: raw.id as number | null, adv: raw.adv,
          ...(raw.duel === true ? { duel: true as const } : {}),
          ...(raw.pick === 0 || raw.pick === 1 ? { pick: raw.pick } : {}),
          ...(isDeckCardAt(deck, raw.look) ? { look: raw.look as number } : {}),
        }] : []);
      const friendQueue = list(saved.friendQueue).slice(0, maxFriendItems).flatMap((raw): FriendQuestion[] =>
        isRecord(raw) && isCircle(raw.circle) && CardText.isValid(raw.text as string) ? [{ circle: raw.circle, text: raw.text as string }] : []);
      const pending = list(saved.pending).slice(0, maxFriendItems).flatMap((raw): PendingCard[] =>
        isRecord(raw) && isCircle(raw.circle) && CardText.isValid(raw.text as string)
          ? [{ circle: raw.circle, text: CardText.create(raw.text as string).value, prompt: typeof raw.prompt === 'string' ? raw.prompt : '' }] : []);
      let phase: Phase = phases.includes(saved.phase as Phase) ? (saved.phase as Phase) : 'play';
      if ((phase === 'handover' || phase === 'friend') && friendQueue.length === 0) phase = phase === 'friend' && pending.length > 0 ? 'handback' : 'play';
      if ((phase === 'handback' || phase === 'review') && pending.length === 0) phase = 'play';
      const inFriendTurn = phase === 'handover' || phase === 'friend';
      // A duel choice counts only on a duel, and a second-look card only once the deck is finished.
      const position = saved.pos as number;
      const pick = (saved.pick === 0 || saved.pick === 1) && isDuelAt(deck, position) ? saved.pick : null;
      const look = position === deck.length && isDeckCardAt(deck, saved.look) ? (saved.look as number) : null;

      return new SoloGame({
        pick, look, lookDone: look === null && saved.lookDone === true, voyage: null,
        mode: saved.mode, deck: Object.freeze(deck), position: saved.pos as number, cards, nextId: saved.nextId as number,
        phase, history, friendQueue: inFriendTurn ? friendQueue : [], pending: phase === 'play' || phase === 'handover' ? [] : pending,
      });
    } catch {
      return null;
    }
  }

  private state(): State {
    return {
      mode: this.mode, voyage: this.voyage, deck: this.deck, position: this.position, cards: this.cards, nextId: this.nextId,
      phase: this.phase, history: this.history, friendQueue: this.friendQueue, pending: this.pending,
      pick: this.pick, look: this.look, lookDone: this.lookDone,
    };
  }

  /** Whether the game is at the table of Classic sort: not in a friend round, and not on a voyage (IKI-62-R33). */
  private get atTable(): boolean {
    return this.phase === 'play' && this.voyage === null;
  }

  /** The move past the card on the table: one place, or two when it was the chosen card of a duel (IKI-54-R5). */
  private dealt(): Pick<State, 'position' | 'pick'> {
    return { position: this.position + (this.pick === null ? 1 : 2), pick: null };
  }

  private entry(id: number | null, adv: boolean): HistoryEntry {
    return adv && this.pick !== null ? { id, adv, pick: this.pick } : { id, adv };
  }

  /**
   * The places in the deck of the deck cards that were discarded, read from the history: a discarded card, and the
   * card that lost a duel (IKI-54-R7). None when the history does not account for every card dealt.
   */
  private discarded(): number[] {
    const places: number[] = [];
    let place = 0;
    for (const entry of this.history) {
      if (!entry.adv) continue;
      if (entry.pick !== undefined) {
        places.push(place + 1 - entry.pick);
        if (entry.id === null) places.push(place + entry.pick);
        place += 2;
      } else {
        if (entry.id === null) places.push(place);
        place += 1;
      }
    }
    return place === this.position ? places.filter((at) => this.deck[at]?.kind === 'deck').sort((a, b) => a - b) : [];
  }

  private next(change: Partial<State>): SoloResult {
    return { ok: true, game: new SoloGame({ ...this.state(), ...change }) };
  }

  /** Adds a card and remembers it in the history. */
  private store(text: string, source: CardSource, chosen: readonly Circle[], dealsNext: boolean): SoloResult {
    return this.next({
      cards: [...this.cards, soloCard(this.nextId, text, source, chosen)],
      nextId: this.nextId + 1,
      ...(dealsNext ? this.dealt() : {}),
      history: remember(this.history, this.entry(this.nextId, dealsNext)),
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

function inAllCircles(card: SoloCard): boolean {
  return circles.every((circle) => card.circles.contains(circle));
}

/** Whether the card at this place opens a duel: it is marked, and it and the next item are both deck cards. */
function isDuelAt(deck: readonly DeckItem[], place: number): boolean {
  const first = deck[place];
  return first?.kind === 'deck' && first.duel === true && deck[place + 1]?.kind === 'deck';
}

function isDeckCardAt(deck: readonly DeckItem[], place: unknown): boolean {
  return Number.isInteger(place) && deck[place as number]?.kind === 'deck';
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
  if (raw.kind === 'deck') return Object.freeze(raw.duel === true ? { kind: 'deck', text: raw.text, duel: true } : { kind: 'deck', text: raw.text });
  if (raw.kind === 'prompt' && isCircle(raw.circle)) return Object.freeze({ kind: 'prompt', circle: raw.circle, text: raw.text });
  throw new RangeError('deck item kind');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
