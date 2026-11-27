// The solo game: one player's deck, kept cards and progress (IKI-34). It is the aggregate root of the Reflection
// context. A game is never changed in place: each method gives back a new game, or a rule violation and no change
// (IKI-34-R4, IKI-34-R7).
import { CardText } from '../shared/cardText';
import { circles, isCircle, type Circle } from '../shared/circle';
import { CircleSet } from '../shared/circleSet';
import type { RandomSource } from '../shared/randomSource';
import { Region } from '../shared/region';
import { buildDeck, gameModes, type DeckItem, type GameMode } from './deckBuilder';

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

/** Why a method refused to change the game. */
export type RuleViolation = 'NoCardOnTable' | 'CircleInvalid' | 'NotADeckCard';

export type SoloResult = { ok: true; game: SoloGame } | { ok: false; code: RuleViolation };

/** A game as it is saved. The shape is the one the prototype saved (IKI-11). */
export interface SoloSnapshot {
  v: 1;
  phase: 'play';
  mode: GameMode;
  deck: DeckItem[];
  pos: number;
  cards: { id: number; text: string; source: CardSource; circles: Circle[] }[];
  nextId: number;
}

export class SoloGame {
  private constructor(
    readonly mode: GameMode,
    /** The dealt deck. Its order is fixed for the whole game (IKI-3-R4). */
    readonly deck: readonly DeckItem[],
    /** How many cards have been kept, discarded or skipped. */
    readonly position: number,
    readonly cards: readonly SoloCard[],
    private readonly nextId: number,
  ) {
    Object.freeze(this);
  }

  /** Starts a new game: builds and shuffles the deck for the mode (IKI-2-R4). */
  static start(mode: GameMode, random: RandomSource): SoloGame {
    return SoloGame.withDeck(mode, buildDeck(mode, random));
  }

  /** A new game on a deck that has already been dealt. */
  static withDeck(mode: GameMode, deck: readonly DeckItem[]): SoloGame {
    return new SoloGame(mode, Object.freeze(deck.map((item) => Object.freeze({ ...item }))), 0, Object.freeze([]), 1);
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

  /** How many kept cards are in each circle. A card counts once for every circle it is in (IKI-3-R5). */
  get keptIn(): Record<Circle, number> {
    return Object.fromEntries(circles.map((c) => [c, this.cards.filter((card) => card.circles.contains(c)).length])) as Record<Circle, number>;
  }

  /** Keeps the deck card on the table in the circles chosen, and deals the next card (IKI-4-R4). */
  keepCurrent(chosen: readonly Circle[]): SoloResult {
    const item = this.current;
    if (!item) return { ok: false, code: 'NoCardOnTable' };
    if (chosen.length === 0 || !chosen.every(isCircle)) return { ok: false, code: 'CircleInvalid' };
    if (item.kind !== 'deck') return { ok: false, code: 'NotADeckCard' };
    const card = soloCard(this.nextId, item.text, 'deck', chosen);
    return { ok: true, game: new SoloGame(this.mode, this.deck, this.position + 1, Object.freeze([...this.cards, card]), this.nextId + 1) };
  }

  /** Discards the card on the table, or skips a prompt, and deals the next card (IKI-4-R5). */
  discardCurrent(): SoloResult {
    if (!this.current) return { ok: false, code: 'NoCardOnTable' };
    return { ok: true, game: new SoloGame(this.mode, this.deck, this.position + 1, this.cards, this.nextId) };
  }

  toSnapshot(): SoloSnapshot {
    return {
      v: 1,
      phase: 'play',
      mode: this.mode,
      deck: this.deck.map((item) => ({ ...item })),
      pos: this.position,
      cards: this.cards.map((c) => ({ id: c.id, text: c.text.value, source: c.source, circles: [...c.circles.circles] })),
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
      return new SoloGame(saved.mode, Object.freeze(deck), saved.pos as number, Object.freeze(cards), saved.nextId as number);
    } catch {
      return null;
    }
  }
}

/** Makes a kept card. Fails if the text or the circles are not valid. */
export function soloCard(id: number, text: string, source: CardSource, chosen: readonly Circle[]): SoloCard {
  const set = CircleSet.of(chosen);
  return Object.freeze({ id, text: CardText.create(text), source, circles: set, region: Region.from(set) });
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
