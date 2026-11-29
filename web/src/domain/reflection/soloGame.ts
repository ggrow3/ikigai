// The solo game: one player's deck, kept cards and progress (IKI-34). It is the aggregate root of the Reflection
// context. A game is never changed in place: each method gives back a new game, or a rule violation and no change
// (IKI-34-R4, IKI-34-R7).
import { deckCards } from '@/data/deck';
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
  /** The entry is the choice of a duel, not a keep or a discard (IKI-54-R6). */
  readonly duel?: true;
  /** The card of a duel that was on the table when it was kept or discarded: 0 the first, 1 the second. */
  readonly pick?: DuelPick;
  /** The entry is the decision on the second-look card, which is at this place in the deck (IKI-54-R8). */
  readonly look?: number;
  /** In a Patience game: the place in the deck of the card that was kept or discarded (IKI-58-R12). */
  readonly at?: number;
}

/** A solo game is a Quick game, a Full game, a game of Patience or a game of Sweep (IKI-2-R2, IKI-58-R1, IKI-59-R1). */
export type SoloMode = GameMode | 'patience' | 'sweep';

/** The numbers of Sweep: 20 tiles, 5 by 4, of which 17 hide a deck card and 3 hide a doubt (IKI-59). */
export const sweepRules = Object.freeze({ tiles: 20, columns: 5, rows: 4, cards: 17, doubts: 3 });

/**
 * How a tile of Sweep looks: face down, flagged, with its card on the table, turned with its number, a doubt that
 * was turned, or, once the game is lost, a card that was never turned and is now shown (IKI-59-R12).
 */
export type SweepTileState = 'down' | 'flagged' | 'table' | 'turned' | 'doubt' | 'shown';

export interface SweepTile {
  /** Its place in the grid, row by row, from 0. */
  readonly tile: number;
  /** Its row and its column, from 1. */
  readonly row: number;
  readonly column: number;
  readonly state: SweepTileState;
  /** How many doubts touch the tile, once its card is kept or discarded (IKI-59-R5). */
  readonly number: number | null;
  /** The text of its card, while the card is on the table or shown at the end. */
  readonly text: string | null;
}

/** A game of Sweep as its grid shows it (IKI-59-R11). */
export interface SweepView {
  readonly tiles: readonly SweepTile[];
  /** The tile whose card is on the table, or null. */
  readonly table: number | null;
  readonly doubtsLeft: number;
  readonly doubtsTurned: number;
  readonly flagged: number;
  readonly kept: number;
  readonly outcome: 'won' | 'lost' | null;
  /** Won with no doubt turned (IKI-59-R13). */
  readonly clean: boolean;
  /** What the doubt just turned took: the text of the card kept last, or no text when nothing was kept. Null otherwise. */
  readonly loss: { readonly text: string | null } | null;
}

/** The numbers of Patience: 20 cards in 4 columns of 5, 6 places in each circle and 3 discards (IKI-58). */
export const patienceRules = Object.freeze({ cards: 20, columns: 4, perColumn: 5, places: 6, discards: 3 });

/** The regions that must each hold a card for the player to be out (IKI-58-R13). */
const outRegions: readonly (readonly Circle[])[] = [['love', 'good'], ['love', 'needs'], ['good', 'paid'], ['needs', 'paid'], ['love', 'good', 'needs', 'paid']];

/** A card still in a column of a Patience game. */
export interface PatienceCard {
  /** Its place in the deck: column times 5, plus its place in the column from the top. */
  readonly place: number;
  readonly text: string;
  /** The bottom card of its column, which is the only one that can be taken (IKI-58-R3). */
  readonly free: boolean;
}

/** A Patience game as the table shows it (IKI-58-R11). */
export interface PatienceView {
  readonly columns: readonly (readonly PatienceCard[])[];
  /** The place of the card on the table, or null. */
  readonly table: number | null;
  readonly placesLeft: Readonly<Record<Circle, number>>;
  readonly discardsLeft: number;
  /** How many cards have been kept or discarded. */
  readonly turns: number;
  readonly regions: readonly { readonly key: string; readonly name: string; readonly filled: boolean }[];
  /** Won when the player is out, lost when they cannot be any more, null while the game goes on. */
  readonly outcome: 'won' | 'lost' | null;
  /** The names of the regions that hold no card. */
  readonly emptyRegions: readonly string[];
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
  | 'NoDuelOnTable' | 'NoSecondLook' | 'FinalCutNotNeeded' | FinalCutMissing
  | 'NotPatience' | 'NotInPatience' | 'GameOver' | 'NotFree' | 'CircleFull' | 'NoDiscardLeft'
  | 'NotSweep' | 'NotInSweep' | 'CardOnTable' | 'NotFaceDown' | 'Flagged';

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
  history: { id: number | null; adv: boolean; duel?: true; pick?: DuelPick; look?: number; at?: number }[];
  friendQueue: { circle: Circle; text: string }[];
  pending: { circle: Circle; text: string; prompt: string }[];
  nextId: number;
  /** The card of the duel on the table that the player chose and is now sorting (IKI-54). Left out when none. */
  pick?: DuelPick;
  /** The place in the deck of the second-look card on the table. Left out when none. */
  look?: number;
  /** The second look has been used. Left out until then (IKI-54-R9). */
  lookDone?: true;
  /** In a Patience game: the place of the card on the table. Left out when none (IKI-58-R4). */
  table?: number;
  /** The player gave a Patience game up. Left out until then (IKI-58-R15). */
  gaveUp?: true;
  /** In a game of Sweep: the tiles that hide a doubt, the doubts turned, and the tiles flagged. Left out while empty (IKI-59). */
  doubts?: number[];
  hit?: number[];
  flags?: number[];
}

interface State {
  readonly mode: SoloMode;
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
  readonly table: number | null;
  readonly gaveUp: boolean;
  readonly doubts: readonly number[];
  readonly hit: readonly number[];
  readonly flags: readonly number[];
  readonly loss: { readonly text: string | null } | null;
}

/** What every game starts with besides its deck. */
const blank = Object.freeze({
  position: 0, cards: [], nextId: 1, phase: 'play' as Phase, history: [], friendQueue: [], pending: [], pick: null, look: null, lookDone: false,
  table: null, gaveUp: false, doubts: [], hit: [], flags: [], loss: null,
});

const refuse = (code: RuleViolation): SoloResult => ({ ok: false, code });

export class SoloGame {
  readonly mode: SoloMode;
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
  /** In a Patience game: the place of the card on the table, or null (IKI-58-R4). */
  private readonly table: number | null;
  private readonly gaveUp: boolean;
  /** In a game of Sweep: where the doubts are, which were turned, which tiles are flagged, and what the last doubt took (IKI-59). */
  private readonly doubts: readonly number[];
  private readonly hit: readonly number[];
  private readonly flags: readonly number[];
  private readonly loss: { readonly text: string | null } | null;

  private constructor(state: State) {
    this.table = state.table;
    this.gaveUp = state.gaveUp;
    this.doubts = Object.freeze([...state.doubts]);
    this.hit = Object.freeze([...state.hit]);
    this.flags = Object.freeze([...state.flags]);
    this.loss = state.loss;
    this.pick = state.pick;
    this.look = state.look;
    this.lookDone = state.lookDone;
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
      ...blank, mode, deck: Object.freeze(deck.map((item) => Object.freeze({ ...item }))),
    });
  }

  /** Starts a game of Patience: 20 deck cards, drawn at random without repeats, and no prompt (IKI-58-R2). */
  static startPatience(random: RandomSource): SoloGame {
    return SoloGame.patienceWith(shuffle(deckCards, random).slice(0, patienceRules.cards));
  }

  /** A new game of Patience on cards that have already been drawn. Column by column, top to bottom. */
  static patienceWith(texts: readonly string[]): SoloGame {
    return new SoloGame({
      ...blank, mode: 'patience', deck: Object.freeze(texts.map((text): DeckItem => Object.freeze({ kind: 'deck', text }))),
    });
  }

  /** Starts a game of Sweep: 20 tiles face down. The doubts and the cards are placed when the first tile is turned (IKI-59-R2, IKI-59-R3). */
  static startSweep(): SoloGame {
    return new SoloGame({ ...blank, mode: 'sweep', deck: Object.freeze([]) });
  }

  /** A game of Sweep whose 17 cards and 3 doubts are already placed. The cards lie on the tiles with no doubt, row by row. */
  static sweepWith(texts: readonly string[], doubts: readonly number[]): SoloGame {
    return new SoloGame({
      ...blank, mode: 'sweep', deck: Object.freeze(texts.map((text): DeckItem => Object.freeze({ kind: 'deck', text }))), doubts: [...doubts].sort((a, b) => a - b),
    });
  }

  /** The game as a grid of Sweep shows it, or null when it is not a game of Sweep (IKI-59-R11). */
  get sweep(): SweepView | null {
    if (this.mode !== 'sweep') return null;
    const rules = sweepRules;
    const cardTiles = this.cardTiles();
    const decided = this.history.flatMap((entry) => (entry.at === undefined ? [] : [entry.at]));
    const lost = this.hit.length >= rules.doubts;
    const won = !lost && cardTiles.length > 0 && decided.length >= cardTiles.length;
    const touching = (tile: number) => this.doubts.filter((doubt) =>
      doubt !== tile && Math.abs(Math.floor(doubt / rules.columns) - Math.floor(tile / rules.columns)) <= 1 && Math.abs((doubt % rules.columns) - (tile % rules.columns)) <= 1).length;
    const tiles = Array.from({ length: rules.tiles }, (_, tile): SweepTile => {
      const place = { tile, row: Math.floor(tile / rules.columns) + 1, column: (tile % rules.columns) + 1 };
      const card = cardTiles.indexOf(tile);
      if (this.hit.includes(tile)) return { ...place, state: 'doubt', number: null, text: null };
      if (card >= 0 && decided.includes(card)) return { ...place, state: 'turned', number: touching(tile), text: null };
      if (card >= 0 && card === this.table) return { ...place, state: 'table', number: null, text: this.deck[card]!.text };
      if (card >= 0 && lost) return { ...place, state: 'shown', number: null, text: this.deck[card]!.text };
      return { ...place, state: this.flags.includes(tile) ? 'flagged' : 'down', number: null, text: null };
    });
    return {
      tiles, table: this.table === null ? null : cardTiles[this.table] ?? null, doubtsLeft: rules.doubts - this.hit.length, doubtsTurned: this.hit.length,
      flagged: tiles.filter((tile) => tile.state === 'flagged').length, kept: this.cards.length, outcome: lost ? 'lost' : won ? 'won' : null,
      clean: won && this.hit.length === 0, loss: this.loss,
    };
  }

  /**
   * Turns a face-down tile. The first tile turned places the doubts, never under it, and the cards (IKI-59-R3). A
   * card goes on the table to be sorted (IKI-59-R4). A doubt takes the card kept last (IKI-59-R7, IKI-59-R8).
   */
  turnTile(tile: number, random: RandomSource): SoloResult {
    const view = this.sweep;
    if (!view) return refuse('NotSweep');
    if (view.outcome) return refuse('GameOver');
    if (this.table !== null) return refuse('CardOnTable');
    const state = view.tiles[tile]?.state;
    if (state === 'flagged') return refuse('Flagged');
    if (state !== 'down') return refuse('NotFaceDown');
    let placed: Pick<State, 'deck' | 'doubts'> = { deck: this.deck, doubts: this.doubts };
    if (this.deck.length === 0) {
      const others = Array.from({ length: sweepRules.tiles }, (_, at) => at).filter((at) => at !== tile);
      placed = {
        doubts: shuffle(others, random).slice(0, sweepRules.doubts).sort((a, b) => a - b),
        deck: Object.freeze(shuffle(deckCards, random).slice(0, sweepRules.cards).map((text): DeckItem => Object.freeze({ kind: 'deck', text }))),
      };
    }
    if (placed.doubts.includes(tile)) {
      // The history entry of the card that is lost says from now on that nothing was kept there.
      const last = this.cards[this.cards.length - 1];
      return this.next({
        ...placed, hit: [...this.hit, tile], cards: this.cards.slice(0, -1), loss: { text: last ? last.text.value : null },
        history: this.history.map((entry) => (last && entry.id === last.id ? { ...entry, id: null } : entry)),
      });
    }
    const cardTiles = Array.from({ length: sweepRules.tiles }, (_, at) => at).filter((at) => !placed.doubts.includes(at));
    return this.next({ ...placed, table: cardTiles.indexOf(tile), loss: null });
  }

  /** Flags a face-down tile as a suspected doubt, or takes its flag off (IKI-59-R9). */
  flagTile(tile: number): SoloResult {
    const view = this.sweep;
    if (!view) return refuse('NotSweep');
    if (view.outcome) return refuse('GameOver');
    const state = view.tiles[tile]?.state;
    if (state === 'flagged') return this.next({ flags: this.flags.filter((at) => at !== tile) });
    if (state !== 'down') return refuse('NotFaceDown');
    return this.next({ flags: [...this.flags, tile].sort((a, b) => a - b) });
  }

  /** The tiles that hide a card, row by row, once the doubts are placed. The card at a place in the deck is on the tile at that place here. */
  private cardTiles(): number[] {
    if (this.deck.length === 0) return [];
    return Array.from({ length: sweepRules.tiles }, (_, at) => at).filter((at) => !this.doubts.includes(at));
  }

  /** Keeps the card on the table of a game of Sweep, or discards it when no circles are given (IKI-59-R5). */
  private sweepDecide(chosen: readonly Circle[] | null): SoloResult {
    if (this.sweep!.outcome) return refuse('GameOver');
    if (this.table === null) return refuse('NoCardOnTable');
    if (chosen !== null && !validCircles(chosen)) return refuse('CircleInvalid');
    const moved = { table: null, position: this.position + 1, loss: null };
    if (chosen === null) return this.next({ ...moved, history: remember(this.history, { id: null, adv: true, at: this.table }) });
    return this.next({
      ...moved, cards: [...this.cards, soloCard(this.nextId, this.deck[this.table]!.text, 'deck', chosen)], nextId: this.nextId + 1,
      history: remember(this.history, { id: this.nextId, adv: true, at: this.table }),
    });
  }

  /**
   * Reads a saved game of Sweep back. Its deck is 17 deck cards with 3 doubts on the grid, or nothing yet. What
   * cannot be right in the rest is dropped, as the rest of a saved game is read leniently.
   */
  private static restoreSweep(saved: Record<string, unknown>): SoloGame | null {
    if (!Array.isArray(saved.deck)) return null;
    const tilesIn = (value: unknown) => [...new Set(list(value).filter((at): at is number => Number.isInteger(at) && (at as number) >= 0 && (at as number) < sweepRules.tiles))];
    if (saved.deck.length === 0) return new SoloGame({ ...blank, mode: 'sweep', deck: Object.freeze([]), flags: tilesIn(saved.flags).sort((a, b) => a - b) });
    const deck = saved.deck.map(readDeckItem);
    const doubts = tilesIn(saved.doubts).sort((a, b) => a - b);
    if (deck.length !== sweepRules.cards || deck.some((item) => item.kind !== 'deck') || doubts.length !== sweepRules.doubts || list(saved.doubts).length !== doubts.length) return null;
    const hit = tilesIn(saved.hit).filter((at) => doubts.includes(at));
    const chosenFor = new Map<number, readonly Circle[]>();
    for (const raw of list(saved.cards)) {
      if (isRecord(raw) && Number.isInteger(raw.id) && (raw.id as number) >= 1 && Array.isArray(raw.circles) && !chosenFor.has(raw.id as number))
        chosenFor.set(raw.id as number, raw.circles as Circle[]);
    }
    const history: HistoryEntry[] = [];
    const cards: SoloCard[] = [];
    for (const raw of list(saved.history)) {
      if (!isRecord(raw) || !Number.isInteger(raw.at) || (raw.at as number) < 0 || (raw.at as number) >= deck.length) continue;
      const at = raw.at as number;
      if (history.some((entry) => entry.at === at)) continue;
      const chosen = typeof raw.id === 'number' && !cards.some((card) => card.id === raw.id) ? chosenFor.get(raw.id) : undefined;
      if (chosen) cards.push(soloCard(raw.id as number, deck[at]!.text, 'deck', chosen));
      history.push({ id: chosen ? (raw.id as number) : null, adv: true, at });
    }
    const over = hit.length >= sweepRules.doubts || history.length >= deck.length;
    const table = !over && Number.isInteger(saved.table) && (saved.table as number) >= 0 && (saved.table as number) < deck.length
      && !history.some((entry) => entry.at === saved.table) ? (saved.table as number) : null;
    const cardTiles = Array.from({ length: sweepRules.tiles }, (_, at) => at).filter((at) => !doubts.includes(at));
    const turned = [...hit, ...history.map((entry) => cardTiles[entry.at!]!), ...(table === null ? [] : [cardTiles[table]!])];
    const highest = Math.max(0, ...cards.map((card) => card.id));
    return new SoloGame({
      ...blank, mode: 'sweep', deck: Object.freeze(deck), doubts, hit, history, cards, table, position: history.length,
      flags: tilesIn(saved.flags).filter((at) => !turned.includes(at)).sort((a, b) => a - b),
      nextId: Number.isInteger(saved.nextId) ? Math.max(saved.nextId as number, highest + 1) : highest + 1,
    });
  }

  /** The game as a table of Patience shows it, or null when it is not a game of Patience (IKI-58-R11). */
  get patience(): PatienceView | null {
    if (this.mode !== 'patience') return null;
    const rules = patienceRules;
    const taken = this.history.flatMap((entry) => (entry.at === undefined ? [] : [entry.at]));
    const columns = Array.from({ length: rules.columns }, (_, column) => {
      const left = Array.from({ length: rules.perColumn }, (_, row) => column * rules.perColumn + row).filter((place) => place < this.deck.length && !taken.includes(place));
      return left.map((place, index): PatienceCard => ({ place, text: this.deck[place]!.text, free: index === left.length - 1 }));
    });
    const kept = this.keptIn;
    const placesLeft = Object.fromEntries(circles.map((circle) => [circle, rules.places - kept[circle]])) as Record<Circle, number>;
    const regions = outRegions.map((members) => {
      const region = Region.from(CircleSet.of(members));
      return { key: region.key, name: region.name, filled: this.cards.some((card) => card.region.key === region.key) };
    });
    const won = regions.every((region) => region.filled);
    const stuck = this.gaveUp || columns.every((column) => column.length === 0) || circles.every((circle) => placesLeft[circle] <= 0);
    return {
      columns, table: this.table, placesLeft, turns: this.position, regions,
      discardsLeft: rules.discards - this.history.filter((entry) => entry.at !== undefined && entry.id === null).length,
      outcome: won ? 'won' : stuck ? 'lost' : null,
      emptyRegions: regions.filter((region) => !region.filled).map((region) => region.name),
    };
  }

  /** Takes the free card of a column and puts it on the table. A card already there goes back (IKI-58-R4, IKI-58-R6). */
  takeCard(place: number): SoloResult {
    const view = this.patience;
    if (!view) return refuse('NotPatience');
    if (view.outcome) return refuse('GameOver');
    if (!view.columns.some((column) => column.some((card) => card.free && card.place === place))) return refuse('NotFree');
    return this.next({ table: place });
  }

  /** Puts the card on the table back at the bottom of its column. No turn is counted (IKI-58-R5). */
  putBack(): SoloResult {
    if (this.mode !== 'patience') return refuse('NotPatience');
    if (this.table === null) return refuse('NoCardOnTable');
    return this.next({ table: null });
  }

  /** Ends a game of Patience as lost (IKI-58-R15). */
  giveUp(): SoloResult {
    const view = this.patience;
    if (!view) return refuse('NotPatience');
    if (view.outcome) return refuse('GameOver');
    return this.next({ gaveUp: true, table: null });
  }

  get total(): number {
    return this.deck.length;
  }

  /**
   * The card on the table, or null once the deck is finished. After a duel is decided it is the chosen card, and
   * during a second look it is the card that came back (IKI-54).
   */
  get current(): DeckItem | null {
    if (this.mode === 'patience' || this.mode === 'sweep') return this.table === null ? null : this.deck[this.table] ?? null;
    if (this.look !== null) return this.deck[this.look] ?? null;
    return this.deck[this.position + (this.pick ?? 0)] ?? null;
  }

  /** The two cards of the duel on the table, or null when the card on the table is not an undecided duel (IKI-54-R3). */
  get duel(): readonly [DeckItem, DeckItem] | null {
    if (this.mode === 'patience' || this.mode === 'sweep' || this.look !== null || this.pick !== null || !isDuelAt(this.deck, this.position)) return null;
    return [this.deck[this.position]!, this.deck[this.position + 1]!];
  }

  /** The discarded card that is back on the table for a second look, or null (IKI-54-R7). */
  get secondLook(): DeckItem | null {
    return this.look === null ? null : this.deck[this.look] ?? null;
  }

  /** Whether the deck is finished and a second look is still to be offered (IKI-54-R7, IKI-54-R9). */
  get secondLookDue(): boolean {
    return this.mode !== 'patience' && this.mode !== 'sweep' && this.phase === 'play' && this.isDeckFinished && this.look === null && !this.lookDone && this.discarded().length > 0;
  }

  /** The cards in all four circles, when there are more than may stay; otherwise none (IKI-54-R10, IKI-54-R11). */
  get finalCutCards(): readonly SoloCard[] {
    // Patience has no final cut: its places already limit the centre (IKI-58-R19). Sweep has none either (IKI-59-R17).
    if (this.mode === 'patience' || this.mode === 'sweep') return [];
    const centre = this.cards.filter(inAllCircles);
    return centre.length > finalCutLimit ? centre : [];
  }

  get needsFinalCut(): boolean {
    return this.finalCutCards.length > 0;
  }

  get isDeckFinished(): boolean {
    if (this.mode === 'patience') return this.patience!.outcome !== null;
    if (this.mode === 'sweep') return this.sweep!.outcome !== null;
    return this.position >= this.deck.length;
  }

  /** Whether there is a keep, discard or skip to step back from (IKI-6-R3). */
  get canUndo(): boolean {
    if (this.mode === 'patience') return this.history.length > 0 && this.patience!.outcome === null;
    // A turned tile has shown what it hides, so Sweep has no undo (IKI-59-R17).
    if (this.mode === 'sweep') return false;
    return this.history.length > 0;
  }

  /** How many kept cards are in each circle. A card counts once for every circle it is in (IKI-3-R5). */
  get keptIn(): Record<Circle, number> {
    return Object.fromEntries(circles.map((c) => [c, this.cards.filter((card) => card.circles.contains(c)).length])) as Record<Circle, number>;
  }

  /** Keeps the deck card on the table in the circles chosen, and deals the next card (IKI-4-R4). */
  keepCurrent(chosen: readonly Circle[]): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    if (this.mode === 'patience') return this.decide(chosen, null);
    if (this.mode === 'sweep') return this.sweepDecide(chosen);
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
    if (this.phase !== 'play') return refuse('WrongPhase');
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
    if (this.mode === 'sweep') return refuse('NotInSweep');
    if (this.mode === 'patience') return refuse('NotInPatience');
    if (this.phase !== 'play') return refuse('WrongPhase');
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (!CardText.isValid(text)) return refuse('TextInvalid');
    return this.store(text, 'own', chosen, false);
  }

  /** Discards the card on the table, or skips a prompt, and deals the next card (IKI-4-R5, IKI-5-R4). */
  discardCurrent(): SoloResult {
    if (this.phase !== 'play') return refuse('WrongPhase');
    if (this.mode === 'patience') return this.decide(null, null);
    if (this.mode === 'sweep') return this.sweepDecide(null);
    if (!this.current) return refuse('NoCardOnTable');
    if (this.look !== null) return this.next({ history: remember(this.history, { id: null, adv: false, look: this.look }), look: null, lookDone: true });
    return this.next({ ...this.dealt(), history: remember(this.history, this.entry(null, true)) });
  }

  /** Steps back from the most recent keep, discard or skip (IKI-6-R2). */
  undo(): SoloResult {
    if (this.mode === 'sweep') return refuse('NotInSweep');
    if (this.phase !== 'play') return refuse('WrongPhase');
    if (this.mode === 'patience' && this.patience!.outcome) return refuse('GameOver');
    const last = this.history[this.history.length - 1];
    if (!last) return refuse('NothingToUndo');
    const history = this.history.slice(0, -1);
    const cards = last.id === null ? this.cards : this.cards.filter((card) => card.id !== last.id);
    // In Patience the card goes back to the bottom of its column, and one turn fewer is counted (IKI-58-R20).
    if (this.mode === 'patience') return this.next({ history, cards, position: Math.max(0, this.position - 1), table: null });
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
    if (this.mode === 'sweep') return refuse('NotInSweep');
    if (this.mode === 'patience') return refuse('NotInPatience');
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
    if (this.mode === 'sweep') return refuse('NotInSweep');
    if (this.mode === 'patience') return refuse('NotInPatience');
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
      ...(this.table !== null ? { table: this.table } : {}),
      ...(this.gaveUp ? { gaveUp: true as const } : {}),
      ...(this.doubts.length > 0 ? { doubts: [...this.doubts] } : {}),
      ...(this.hit.length > 0 ? { hit: [...this.hit] } : {}),
      ...(this.flags.length > 0 ? { flags: [...this.flags] } : {}),
    };
  }

  /**
   * Keeps the card on the table of a Patience game in the circles chosen, or discards it when none are given.
   * A circle with no place left refuses the card, and so does a discard when none is left (IKI-58-R7 to
   * IKI-58-R12). A saved game is read back with the ids its cards had.
   */
  private decide(chosen: readonly Circle[] | null, savedId: number | null): SoloResult {
    const view = this.patience!;
    if (view.outcome) return refuse('GameOver');
    if (this.table === null) return refuse('NoCardOnTable');
    const moved = { table: null, position: this.position + 1 };
    if (chosen === null) {
      if (view.discardsLeft <= 0) return refuse('NoDiscardLeft');
      return this.next({ ...moved, history: remember(this.history, { id: null, adv: true, at: this.table }) });
    }
    if (!validCircles(chosen)) return refuse('CircleInvalid');
    if (chosen.some((circle) => view.placesLeft[circle] <= 0)) return refuse('CircleFull');
    const id = savedId ?? this.nextId;
    return this.next({
      ...moved, cards: [...this.cards, soloCard(id, this.deck[this.table]!.text, 'deck', chosen)], nextId: Math.max(this.nextId, id + 1),
      history: remember(this.history, { id, adv: true, at: this.table }),
    });
  }

  /**
   * Reads a saved game of Patience back by playing its history again from the deck, so that what comes back is a
   * game that could have been played: every card taken was free, no circle is over full and no discard too many.
   * The history is read leniently, as the rest of a saved game is: it is played as far as it can be right, and
   * what follows is dropped with its cards.
   */
  private static restorePatience(saved: Record<string, unknown>): SoloGame | null {
    if (!Array.isArray(saved.deck) || saved.deck.length !== patienceRules.cards || !Array.isArray(saved.cards)) return null;
    const deck = saved.deck.map(readDeckItem);
    if (deck.some((item) => item.kind !== 'deck')) return null;
    const chosenFor = new Map<number, readonly Circle[]>();
    for (const raw of saved.cards) {
      if (isRecord(raw) && Number.isInteger(raw.id) && (raw.id as number) >= 1 && Array.isArray(raw.circles) && !chosenFor.has(raw.id as number))
        chosenFor.set(raw.id as number, raw.circles as Circle[]);
    }
    let game = SoloGame.patienceWith(deck.map((item) => item.text));
    for (const raw of list(saved.history)) {
      const taken = isRecord(raw) ? game.takeCard(raw.at as number) : null;
      if (!isRecord(raw) || !taken?.ok) break;
      const chosen = raw.id === null ? null : chosenFor.get(raw.id as number);
      if (chosen === undefined || (raw.id !== null && game.cards.some((card) => card.id === raw.id))) break;
      const decided = taken.game.decide(chosen, raw.id as number | null);
      if (!decided.ok) break;
      game = decided.game;
    }
    const nextId = Number.isInteger(saved.nextId) ? Math.max(saved.nextId as number, game.nextId) : game.nextId;
    const gaveUp = saved.gaveUp === true && game.patience!.outcome === null;
    const onTable = gaveUp ? null : game.takeCard(saved.table as number);
    return new SoloGame({ ...game.state(), nextId, gaveUp, table: onTable?.ok ? (saved.table as number) : null });
  }

  /** Reads a saved game back. Gives null for anything that is not a valid saved game (IKI-2-R6). */
  static restore(saved: unknown): SoloGame | null {
    try {
      if (!isRecord(saved) || saved.v !== 1) return null;
      if (saved.mode === 'patience') return SoloGame.restorePatience(saved);
      if (saved.mode === 'sweep') return SoloGame.restoreSweep(saved);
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
        ...blank, pick, look, lookDone: look === null && saved.lookDone === true,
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
      pick: this.pick, look: this.look, lookDone: this.lookDone, table: this.table, gaveUp: this.gaveUp,
      doubts: this.doubts, hit: this.hit, flags: this.flags, loss: this.loss,
    };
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
