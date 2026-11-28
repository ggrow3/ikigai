// The Print context (IKI-34): what a print-and-play set consists of for the options a host chose (IKI-36 to
// IKI-39). It is a calculation over the card data and the options, with no state of its own. It lays nothing out:
// the print view does that from the plan made here.
import { CardText } from '../shared/cardText';
import { circles, type Circle } from '../shared/circle';

export type Paper = 'A4' | 'Letter';
export type DeckSize = 'quick' | 'full';
export type Ink = 'colour' | 'mono';

/** What the host can choose on the print page, as in the options table of IKI-39. */
export interface PrintOptions {
  paper: Paper;
  players: number;
  tables: number;
  include: { deck: boolean; prompts: boolean; blanks: boolean; mats: boolean; scoreSheet: boolean; rules: boolean };
  deckSize: DeckSize;
  cardBacks: boolean;
  largeMat: boolean;
  tokens: boolean;
  ink: Ink;
  customCards: string[];
}

export const playerRange = Object.freeze({ min: 1, max: 16 });
export const tableRange = Object.freeze({ min: 1, max: 4 });

/** A sheet holds 9 cards of 63 by 88 mm, 3 by 3 (IKI-36-R1). */
export const cardsPerSheet = 9;
/** How many deck cards and prompt cards each deck size prints (IKI-39 options table). */
export const deckSizes: Readonly<Record<DeckSize, { deck: number; prompts: number }>> = Object.freeze({ quick: { deck: 14, prompts: 6 }, full: { deck: 45, prompts: 16 } });
export const tokensPerPage = 24;
/** A set over this many pages is printed only after a warning (IKI-39-R9). */
export const manyPages = 40;
const largeMatPages = 4;
const rulesPages = 2;

/** US Letter where it is the usual paper, A4 everywhere else. */
export function paperForLocale(locale: string): Paper {
  const region = locale.split('-')[1]?.toUpperCase() ?? '';
  return ['US', 'CA', 'MX', 'PH', 'CL', 'CO', 'VE'].includes(region) ? 'Letter' : 'A4';
}

export function defaultPrintOptions(locale: string): PrintOptions {
  return {
    paper: paperForLocale(locale), players: 4, tables: 1, include: { deck: true, prompts: true, blanks: true, mats: true, scoreSheet: true, rules: true },
    deckSize: 'full', cardBacks: false, largeMat: false, tokens: true, ink: 'colour', customCards: [],
  };
}

/** For 9 or more people in person: tables of at most 6, each playing a Standard game (IKI-40-R25). */
export function suggestedTables(players: number): number {
  return players < 9 ? 1 : Math.min(tableRange.max, Math.ceil(players / 6));
}

/** How many players sit at each table, shared as evenly as they can be. No table is empty. */
export function tableSizes(players: number, tables: number): number[] {
  const count = Math.max(1, Math.min(tables, players));
  return Array.from({ length: count }, (_, index) => Math.floor(players / count) + (index < players % count ? 1 : 0));
}

/** The list of custom cards with one more, taken under the card text rules (IKI-39-R4, IKI-5-R7). */
export function withCustomCard(cards: readonly string[], raw: string): { ok: boolean; cards: string[] } {
  if (!CardText.isValid(raw)) return { ok: false, cards: [...cards] };
  const text = CardText.create(raw).value;
  return { ok: true, cards: cards.some((c) => c.toLowerCase() === text.toLowerCase()) ? [...cards] : [...cards, text] };
}

/** The size of type a card's text is set in: it steps down as the text gets longer, and stops at the smallest (IKI-36-R9). */
export function cardTypeStep(text: string): 'large' | 'medium' | 'small' {
  return text.length <= 28 ? 'large' : text.length <= 56 ? 'medium' : 'small';
}

/** Options read back from where they were kept, put right where they are not options (IKI-39-R8). */
export function cleanPrintOptions(raw: unknown, locale: string): PrintOptions {
  const fallback = defaultPrintOptions(locale);
  if (typeof raw !== 'object' || raw === null) return fallback;
  const given = raw as Record<string, unknown>;
  const whole = (value: unknown, range: { min: number; max: number }, otherwise: number) =>
    typeof value === 'number' && Number.isInteger(value) ? Math.min(range.max, Math.max(range.min, value)) : otherwise;
  const flag = (value: unknown, otherwise: boolean) => (typeof value === 'boolean' ? value : otherwise);
  const include = (typeof given.include === 'object' && given.include !== null ? given.include : {}) as Record<string, unknown>;
  const custom = Array.isArray(given.customCards) ? given.customCards : [];
  return {
    paper: given.paper === 'A4' || given.paper === 'Letter' ? given.paper : fallback.paper,
    players: whole(given.players, playerRange, fallback.players),
    tables: whole(given.tables, tableRange, fallback.tables),
    include: {
      deck: flag(include.deck, true), prompts: flag(include.prompts, true), blanks: flag(include.blanks, true), mats: flag(include.mats, true),
      scoreSheet: flag(include.scoreSheet, true), rules: flag(include.rules, true),
    },
    deckSize: given.deckSize === 'quick' || given.deckSize === 'full' ? given.deckSize : fallback.deckSize,
    cardBacks: flag(given.cardBacks, fallback.cardBacks),
    largeMat: flag(given.largeMat, fallback.largeMat),
    tokens: flag(given.tokens, fallback.tokens),
    ink: given.ink === 'colour' || given.ink === 'mono' ? given.ink : fallback.ink,
    customCards: custom.reduce<string[]>((kept, card) => (typeof card === 'string' ? withCustomCard(kept, card).cards : kept), []),
  };
}

/** One card to print. A deck card has its number; a prompt and a blank card belong to a circle (IKI-36-R3 to R5). */
export type PrintCard =
  | { kind: 'deck'; text: string; number: number }
  | { kind: 'prompt'; circle: Circle; text: string }
  | { kind: 'blank'; circle: Circle };

/** One page of cards. `number` counts the sheets of its kind; `first` is the first sheet of the whole set. */
export interface CardSheet {
  kind: 'deck' | 'prompts' | 'blanks';
  number: number;
  /** A back sheet, printed after its front sheet for double-sided printing (IKI-36-R8). */
  back: boolean;
  first: boolean;
  cards: PrintCard[];
}

export interface PrintPlan {
  cardSheets: CardSheet[];
  cardPages: number;
  /** Blank cards the players need, and how many are printed once rounded up to whole sheets (IKI-39-R3). */
  blanks: { needed: number; printed: number };
  tableSizes: number[];
  mats: number;
  matPages: number;
  scoreSheets: number;
  tokens: number;
  tokenPages: number;
  rulesPages: number;
  pages: number;
  /** True when the set is over 40 pages (IKI-39-R9). */
  warning: boolean;
}

/** What the plan needs from outside this context: the card data, and the allocation of IKI-19 from the Match context. */
export interface PrintSources {
  deck: readonly string[];
  prompts: Readonly<Record<Circle, readonly string[]>>;
  /** How many cards each player writes in a game of that many players. */
  cardsEach: (players: number) => number;
}

function inSheets<T>(items: readonly T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / cardsPerSheet) }, (_, index) => items.slice(index * cardsPerSheet, (index + 1) * cardsPerSheet));
}

/** The whole set for the options: the card sheets in order, deck then prompts then blanks (IKI-36-R7), and the other sheets by count. */
export function planPrint(options: PrintOptions, sources: PrintSources): PrintPlan {
  const size = deckSizes[options.deckSize];
  const blank = (index: number): PrintCard => ({ kind: 'blank', circle: circles[index % circles.length]! });

  const deck: PrintCard[] = options.include.deck
    ? [...sources.deck.slice(0, size.deck), ...options.customCards].map((text, index) => ({ kind: 'deck', text, number: index + 1 }))
    : [];

  // Prompts are taken a circle at a time in turn, so that a short set still has every circle.
  const asked: PrintCard[] = [];
  for (let round = 0; options.include.prompts && asked.length < size.prompts && round < 16; round++)
    for (const circle of circles) {
      const text = sources.prompts[circle][round];
      if (text !== undefined && asked.length < size.prompts) asked.push({ kind: 'prompt', circle, text });
    }
  // The last prompt sheet is filled up with spare blank cards.
  const spare = options.include.blanks && asked.length > 0 ? (cardsPerSheet - (asked.length % cardsPerSheet)) % cardsPerSheet : 0;
  const prompts = [...asked, ...Array.from({ length: spare }, (_, index) => blank(index))];

  const sizes = tableSizes(options.players, options.tables);
  const needed = sizes.reduce((sum, players) => sum + players * sources.cardsEach(players), 0);
  const blankSheets = options.include.blanks ? Math.ceil(needed / cardsPerSheet) : 0;
  const blanks = Array.from({ length: blankSheets * cardsPerSheet }, (_, index) => blank(index));

  const fronts: Omit<CardSheet, 'first' | 'back'>[] = [
    ...inSheets(deck).map((cards, index) => ({ kind: 'deck' as const, number: index + 1, cards })),
    ...inSheets(prompts).map((cards, index) => ({ kind: 'prompts' as const, number: index + 1, cards })),
    ...inSheets(blanks).map((cards, index) => ({ kind: 'blanks' as const, number: index + 1, cards })),
  ];
  const cardSheets = fronts.flatMap((sheet, index): CardSheet[] => [
    { ...sheet, back: false, first: index === 0 },
    ...(options.cardBacks ? [{ ...sheet, back: true, first: false }] : []),
  ]);

  const mats = options.include.mats ? options.players : 0;
  const matPages = mats * (options.largeMat ? largeMatPages : 1);
  const scoreSheets = options.include.scoreSheet ? sizes.length : 0;
  const tokens = options.tokens ? options.players * 2 : 0;
  const tokenPages = Math.ceil(tokens / tokensPerPage);
  const rules = options.include.rules ? rulesPages : 0;
  const pages = cardSheets.length + matPages + scoreSheets + tokenPages + rules;
  return {
    cardSheets, cardPages: cardSheets.length, blanks: { needed: options.include.blanks ? needed : 0, printed: blanks.length }, tableSizes: sizes,
    mats, matPages, scoreSheets, tokens, tokenPages, rulesPages: rules, pages, warning: pages > manyPages,
  };
}
