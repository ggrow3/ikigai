// A voyage: the solo game played as a trip to four islands (IKI-62). The player takes cards aboard at the dock,
// and each island asks its one question about each card aboard. A voyage is a value inside the SoloGame aggregate
// (IKI-34). It is never changed in place: each method gives back a new voyage, or the rule that refused and no change.
import { deckCards } from '@/data/deck';
import { CardText } from '../shared/cardText';
import { circles, isCircle, type Circle } from '../shared/circle';
import type { RandomSource } from '../shared/randomSource';
import { shuffle } from './deckBuilder';

/** The sizes of a voyage: the cards laid on the dock, and the fewest and the most cards aboard at cast off (IKI-62-R2, IKI-62-R7, IKI-62-R8). */
export const voyageSizes = Object.freeze({ dock: 20, least: 6, most: 12 });

/** The islands in the order they are visited, each named by its circle (IKI-62-R10). */
export const islands: readonly Circle[] = circles;

/** Where a voyage is: at the dock, at an island, with the card that came back waiting, or arrived. */
export type VoyageStage = 'dock' | 'island' | 'return' | 'arrived';
const stages: readonly VoyageStage[] = ['dock', 'island', 'return', 'arrived'];

/** A card aboard: a card of the dock or one the player wrote there, and the circles it has gone into so far. */
export interface CardAboard {
  readonly text: string;
  /** The player wrote it. */
  readonly own: boolean;
  readonly circles: readonly Circle[];
}

/** Why a voyage refused a change. */
export type VoyageViolation =
  | 'WrongStage' | 'NotOnDock' | 'AlreadyAboard' | 'NotAboard' | 'ShipFull' | 'TooFewAboard' | 'TextInvalid' | 'NoCardOnTable'
  | 'NothingToUndo' | 'IslandNotFinished' | 'CircleInvalid';

export type VoyageResult = { ok: true; voyage: Voyage } | { ok: false; code: VoyageViolation };

/** A voyage as it is saved, inside the saved game (IKI-62-R30). The dock is the saved game's deck. */
export interface VoyageSnapshot {
  stage: VoyageStage;
  island: number;
  at: number;
  aboard: { text: string; own?: true; circles: Circle[] }[];
  /** The card that came back, while it waits for a decision. */
  back?: string;
}

interface State {
  readonly stage: VoyageStage;
  readonly dock: readonly string[];
  readonly aboard: readonly CardAboard[];
  readonly island: number;
  readonly at: number;
  readonly back: string | null;
}

const refuse = (code: VoyageViolation): VoyageResult => ({ ok: false, code });
const lastIsland = islands.length - 1;

export class Voyage {
  readonly stage: VoyageStage;
  /** The cards laid on the dock, in the order they lie (IKI-62-R2). */
  readonly dock: readonly string[];
  /** The cards aboard, in the order they come at the island being visited. */
  readonly aboard: readonly CardAboard[];
  /** Which island is being visited, from 0. */
  readonly island: number;
  /** How many of the cards aboard have been decided at this island. */
  readonly at: number;
  /** The card that came back from the dock and waits for a decision, or null (IKI-62-R18). */
  readonly back: string | null;

  private constructor(state: State) {
    this.stage = state.stage;
    this.dock = Object.freeze([...state.dock]);
    this.aboard = Object.freeze(state.aboard.map((card) => Object.freeze({ text: card.text, own: card.own, circles: Object.freeze([...card.circles]) })));
    this.island = state.island;
    this.at = state.at;
    this.back = state.back;
    Object.freeze(this);
  }

  /** A new voyage: 20 deck cards, drawn at random without repeats, on the dock (IKI-62-R2). */
  static start(random: RandomSource): Voyage {
    return Voyage.onDock(shuffle(deckCards, random).slice(0, voyageSizes.dock));
  }

  /** A new voyage on a dock that has already been laid out. */
  static onDock(dock: readonly string[]): Voyage {
    return new Voyage({ stage: 'dock', dock, aboard: [], island: 0, at: 0, back: null });
  }

  /** The circle of the island being visited. */
  get circle(): Circle {
    return islands[this.island]!;
  }

  /** The card the island is asking about, or null when there is none. */
  get current(): CardAboard | null {
    return this.stage === 'island' ? this.aboard[this.at] ?? null : null;
  }

  /** Whether every card aboard has been decided at the island being visited (IKI-62-R16). */
  get islandFinished(): boolean {
    return this.stage === 'island' && this.at >= this.aboard.length;
  }

  /** The cards of the dock that are not aboard, in the order of the dock. */
  get left(): readonly string[] {
    return this.dock.filter((card) => !this.isAboard(card));
  }

  /** Whether the ship holds as many cards as it may at the dock (IKI-62-R7). */
  get isFull(): boolean {
    return this.aboard.length >= voyageSizes.most;
  }

  get canCastOff(): boolean {
    return this.stage === 'dock' && this.aboard.length >= voyageSizes.least && this.aboard.length <= voyageSizes.most;
  }

  /** Whether there is a decision of this island to take back (IKI-62-R15). */
  get canUndo(): boolean {
    return this.stage === 'island' && this.at > 0;
  }

  /** Takes a card of the dock aboard (IKI-62-R4). */
  takeAboard(text: string): VoyageResult {
    if (this.stage !== 'dock') return refuse('WrongStage');
    if (!this.dock.includes(text)) return refuse('NotOnDock');
    if (this.isAboard(text)) return refuse('AlreadyAboard');
    if (this.isFull) return refuse('ShipFull');
    return this.next({ aboard: [...this.aboard, { text, own: false, circles: [] }] });
  }

  /** Puts a card that is aboard back ashore. A card the player wrote is gone (IKI-62-R4). */
  putAshore(text: string): VoyageResult {
    if (this.stage !== 'dock') return refuse('WrongStage');
    if (!this.isAboard(text)) return refuse('NotAboard');
    return this.next({ aboard: this.aboard.filter((card) => card.text !== text) });
  }

  /** Takes a card the player wrote aboard (IKI-62-R5). The words of a dock card take that card. */
  writeCard(text: string): VoyageResult {
    if (this.stage !== 'dock') return refuse('WrongStage');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    const words = CardText.create(text).value;
    if (this.isAboard(words)) return refuse('AlreadyAboard');
    if (this.isFull) return refuse('ShipFull');
    return this.next({ aboard: [...this.aboard, { text: words, own: !this.dock.includes(words), circles: [] }] });
  }

  /** Leaves the dock for the first island, with the cards aboard shuffled (IKI-62-R8, IKI-62-R9). */
  castOff(random: RandomSource): VoyageResult {
    if (this.stage !== 'dock') return refuse('WrongStage');
    if (!this.canCastOff) return refuse('TooFewAboard');
    return this.next({ stage: 'island', island: 0, at: 0, aboard: shuffle(this.aboard, random) });
  }

  /** Decides the card the island is asking about: it goes into the island's circle or it does not (IKI-62-R12, IKI-62-R13). */
  decide(goesIn: boolean): VoyageResult {
    if (this.stage !== 'island') return refuse('WrongStage');
    const card = this.current;
    if (!card) return refuse('NoCardOnTable');
    const decided = goesIn ? { ...card, circles: inOrder([...card.circles, this.circle]) } : card;
    return this.next({ at: this.at + 1, aboard: this.aboard.map((other, place) => (place === this.at ? decided : other)) });
  }

  /** Takes back the most recent decision made at this island (IKI-62-R15). */
  undo(): VoyageResult {
    if (this.stage !== 'island') return refuse('WrongStage');
    if (this.at === 0) return refuse('NothingToUndo');
    const place = this.at - 1;
    return this.next({
      at: place,
      aboard: this.aboard.map((card, index) => (index === place ? { ...card, circles: card.circles.filter((circle) => circle !== this.circle) } : card)),
    });
  }

  /**
   * Leaves a finished island. The cards aboard are shuffled for the next one (IKI-62-R17). After the third island
   * one card left on the dock comes back first (IKI-62-R18), and after the fourth the voyage arrives (IKI-62-R21).
   */
  sailOn(random: RandomSource): VoyageResult {
    if (this.stage !== 'island') return refuse('WrongStage');
    if (!this.islandFinished) return refuse('IslandNotFinished');
    if (this.island === lastIsland) return this.next({ stage: 'arrived' });
    const aboard = shuffle(this.aboard, random);
    const left = this.left;
    if (this.island === lastIsland - 1 && left.length > 0) {
      return this.next({ stage: 'return', island: lastIsland, at: 0, aboard, back: left[Math.floor(random.next() * left.length)]! });
    }
    return this.next({ island: this.island + 1, at: 0, aboard });
  }

  /**
   * Takes the card that came back aboard, in the circles chosen for the islands already visited (IKI-62-R19). It
   * is the last of the cards at the island still to come.
   */
  takeBack(chosen: readonly Circle[]): VoyageResult {
    if (this.stage !== 'return' || this.back === null) return refuse('WrongStage');
    const visited = islands.slice(0, this.island);
    if (!chosen.every((circle) => isCircle(circle) && visited.includes(circle))) return refuse('CircleInvalid');
    return this.next({ stage: 'island', back: null, aboard: [...this.aboard, { text: this.back, own: false, circles: inOrder(chosen) }] });
  }

  /** Lets the card that came back go. It stays on the dock (IKI-62-R20). */
  letGo(): VoyageResult {
    if (this.stage !== 'return') return refuse('WrongStage');
    return this.next({ stage: 'island', back: null });
  }

  toSnapshot(): VoyageSnapshot {
    return {
      stage: this.stage,
      island: this.island,
      at: this.at,
      aboard: this.aboard.map((card) => ({ text: card.text, ...(card.own ? { own: true as const } : {}), circles: [...card.circles] })),
      ...(this.back !== null ? { back: this.back } : {}),
    };
  }

  /**
   * Reads a saved voyage back on its dock. It is read leniently, as the history of a solo game is: what cannot be
   * right is put right. Gives null for what is not a voyage at all.
   */
  static restore(saved: unknown, dock: readonly string[]): Voyage | null {
    if (!isRecord(saved) || !Array.isArray(saved.aboard)) return null;
    let stage: VoyageStage = stages.find((known) => known === saved.stage) ?? 'dock';

    // A card is aboard once. A card of the dock is not the player's own, and any other card is.
    const cards: { text: string; own: boolean; given: readonly unknown[] }[] = [];
    for (const raw of saved.aboard as unknown[]) {
      if (!isRecord(raw) || !CardText.isValid(raw.text as string)) continue;
      const text = CardText.create(raw.text as string).value;
      if (cards.some((card) => card.text === text)) continue;
      cards.push({ text, own: !dock.includes(text), given: Array.isArray(raw.circles) ? raw.circles : [] });
    }
    const kept = cards.slice(0, stage === 'dock' ? voyageSizes.most : voyageSizes.most + 1);

    // The card that came back is a card of the dock that is not aboard. Without one the fourth island is next.
    const back = stage === 'return' && typeof saved.back === 'string' && dock.includes(saved.back) && !kept.some((card) => card.text === saved.back) ? saved.back : null;
    if (stage === 'return' && back === null) stage = 'island';
    const waiting = back !== null || (stage === 'island' && saved.stage === 'return');

    let island = Number.isInteger(saved.island) ? Math.min(Math.max(saved.island as number, 0), lastIsland) : 0;
    let at = Number.isInteger(saved.at) ? Math.min(Math.max(saved.at as number, 0), kept.length) : 0;
    if (stage === 'dock') [island, at] = [0, 0];
    if (waiting) [island, at] = [lastIsland, 0];
    if (stage === 'arrived') [island, at] = [lastIsland, kept.length];

    // A card is in no circle of an island that has not asked about it yet.
    const visited = stage === 'dock' ? [] : islands.slice(0, island);
    const aboard = kept.map((card, place) => {
      const asked = stage !== 'dock' && place < at ? [...visited, islands[island]!] : visited;
      return { text: card.text, own: card.own, circles: asked.filter((circle) => card.given.includes(circle)) };
    });
    return new Voyage({ stage, dock, aboard, island, at, back });
  }

  private isAboard(text: string): boolean {
    return this.aboard.some((card) => card.text === text);
  }

  private next(change: Partial<State>): VoyageResult {
    return {
      ok: true,
      voyage: new Voyage({ stage: this.stage, dock: this.dock, aboard: this.aboard, island: this.island, at: this.at, back: this.back, ...change }),
    };
  }
}

/** The circles named, once each, in the order of the islands. */
function inOrder(chosen: readonly Circle[]): Circle[] {
  return islands.filter((circle) => chosen.includes(circle));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
