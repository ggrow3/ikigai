// Requirements: IKI-36-R1, IKI-36-R7, IKI-36-R8, IKI-36-R9, IKI-36-R10, IKI-37-R3, IKI-37-R7, IKI-37-R8, IKI-39-R1, IKI-39-R3, IKI-39-R4, IKI-39-R8,
// IKI-39-R9, IKI-40-R25, IKI-40-R26
import { describe, expect, it } from 'vitest';
import {
  cardsPerSheet, cardTypeStep, cleanPrintOptions, defaultPrintOptions, paperForLocale, planPrint, suggestedTables, tableSizes, withCustomCard,
  type PrintOptions,
} from './printPlan';

// The allocation of IKI-19 and IKI-40, as the Match context gives it: cards each player writes at a table of that size.
const cardsEach = (players: number) => ({ 1: 0, 2: 8, 3: 12, 4: 12, 5: 12, 6: 15, 7: 12, 8: 14 }[players] ?? 12);
const deck = Array.from({ length: 45 }, (_, index) => `Deck card ${index + 1}`);
const prompts = { love: ['L1', 'L2', 'L3', 'L4'], good: ['G1', 'G2', 'G3', 'G4'], needs: ['N1', 'N2', 'N3', 'N4'], paid: ['P1', 'P2', 'P3', 'P4'] };
const plan = (more: Partial<PrintOptions> = {}) => planPrint({ ...defaultPrintOptions('en-GB'), ...more }, { deck, prompts, cardsEach });
const pagesOf = (kind: string, made = plan()) => made.cardSheets.filter((sheet) => sheet.kind === kind).length;

describe('the default set', () => {
  it('is everything, for 4 players at 1 table, on the paper of the place (IKI-39-R1)', () => {
    expect(defaultPrintOptions('en-GB')).toEqual({
      paper: 'A4', players: 4, tables: 1, include: { deck: true, prompts: true, blanks: true, mats: true, scoreSheet: true, rules: true },
      deckSize: 'full', cardBacks: false, largeMat: false, tokens: true, ink: 'colour', customCards: [],
    });
    expect(defaultPrintOptions('en-US').paper).toBe('Letter');
    expect(['en-CA', 'es-MX', 'fr-FR', 'ja-JP', ''].map(paperForLocale)).toEqual(['Letter', 'Letter', 'A4', 'A4', 'A4']);
  });

  it('comes to 13 pages of cards: 5 of deck cards, 2 of prompts and 6 of blanks, in that order (IKI-36-R7)', () => {
    const made = plan();
    expect(made.cardSheets.map((sheet) => sheet.kind)).toEqual([...Array(5).fill('deck'), ...Array(2).fill('prompts'), ...Array(6).fill('blanks')]);
    expect(made.cardSheets.map((sheet) => sheet.number)).toEqual([1, 2, 3, 4, 5, 1, 2, 1, 2, 3, 4, 5, 6]);
    expect(made.blanks).toEqual({ needed: 48, printed: 54 });
    expect(made.cardPages).toBe(13);
  });

  it('puts 9 cards on a sheet and never part of a card (IKI-36-R1, IKI-36-R10)', () => {
    expect(cardsPerSheet).toBe(9);
    const made = plan();
    expect(made.cardSheets.filter((sheet) => sheet.kind === 'deck').map((sheet) => sheet.cards.length)).toEqual([9, 9, 9, 9, 9]);
    expect(made.cardSheets.flatMap((sheet) => sheet.cards).filter((card) => card.kind === 'deck').map((card) => card.kind === 'deck' && card.number))
      .toEqual(Array.from({ length: 45 }, (_, index) => index + 1));
  });

  it('fills the last prompt sheet with 2 spare blank cards', () => {
    const last = plan().cardSheets.filter((sheet) => sheet.kind === 'prompts')[1]!;
    expect(last.cards.map((card) => card.kind)).toEqual([...Array(7).fill('prompt'), 'blank', 'blank']);
  });

  it('prints blank cards for every circle, at least a quarter of those needed for each', () => {
    const blanks = plan().cardSheets.filter((sheet) => sheet.kind === 'blanks').flatMap((sheet) => sheet.cards);
    for (const circle of ['love', 'good', 'needs', 'paid'])
      expect(blanks.filter((card) => card.kind === 'blank' && card.circle === circle).length).toBeGreaterThanOrEqual(12);
  });

  it('has 4 mats, 1 score sheet, 8 vote tokens on 1 page and the 2 pages of rules: 21 pages in all (IKI-37-R7, IKI-37-R8)', () => {
    const made = plan();
    expect([made.mats, made.matPages, made.scoreSheets, made.tokens, made.tokenPages, made.rulesPages]).toEqual([4, 4, 1, 8, 1, 2]);
    expect(made.pages).toBe(13 + 4 + 1 + 1 + 2);
    expect(made.warning).toBe(false);
  });
});

describe('the options', () => {
  it('double the card pages with backs, one back sheet after each front sheet (IKI-36-R8)', () => {
    const made = plan({ cardBacks: true });
    expect(made.cardPages).toBe(26);
    expect(made.cardSheets.slice(0, 4).map((sheet) => [sheet.kind, sheet.back])).toEqual([['deck', false], ['deck', true], ['deck', false], ['deck', true]]);
  });

  it('set the blank cards from the player count, in whole sheets, with a mat for each player (IKI-39-R3)', () => {
    const six = plan({ players: 6 });
    expect(six.blanks).toEqual({ needed: 90, printed: 90 });
    expect(pagesOf('blanks', six)).toBe(10);
    expect(six.mats).toBe(6);
    expect(plan({ players: 5 }).blanks.needed).toBe(60);
    expect(plan({ players: 2 }).blanks).toEqual({ needed: 16, printed: 18 });
    expect(plan({ players: 1 }).blanks).toEqual({ needed: 0, printed: 0 });
  });

  it('print the Quick deck as 14 deck cards and 6 prompts, with a prompt for every circle', () => {
    const quick = plan({ deckSize: 'quick' });
    const cards = quick.cardSheets.flatMap((sheet) => sheet.cards);
    expect(cards.filter((card) => card.kind === 'deck')).toHaveLength(14);
    const asked = cards.filter((card) => card.kind === 'prompt');
    expect(asked).toHaveLength(6);
    expect(new Set(asked.map((card) => card.kind === 'prompt' && card.circle)).size).toBe(4);
  });

  it('leave out what is not included', () => {
    const made = plan({ include: { deck: false, prompts: false, blanks: true, mats: false, scoreSheet: false, rules: false }, tokens: false });
    expect(made.cardSheets.every((sheet) => sheet.kind === 'blanks')).toBe(true);
    expect([made.mats, made.matPages, made.scoreSheets, made.tokens, made.tokenPages, made.rulesPages]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(made.pages).toBe(6);
  });

  it('print the large mat on four pages for each player (IKI-37-R3)', () => {
    expect(plan({ largeMat: true }).matPages).toBe(16);
  });

  it('print two vote tokens for each player (IKI-37-R8)', () => {
    expect(plan({ players: 6 }).tokens).toBe(12);
    expect(plan({ players: 16 }).tokens).toBe(32);
    expect(plan({ players: 16 }).tokenPages).toBe(2);
  });

  it('warn when the set is over 40 pages (IKI-39-R9)', () => {
    expect(plan({ cardBacks: true, largeMat: true }).pages).toBe(26 + 16 + 1 + 1 + 2);
    expect(plan({ cardBacks: true, largeMat: true }).warning).toBe(true);
    expect(plan({ cardBacks: true }).warning).toBe(false);
  });
});

describe('custom cards', () => {
  it('are printed as deck cards after the built-in deck (IKI-39-R4)', () => {
    const made = plan({ customCards: ['Mending bikes', 'Reading aloud', 'Keeping bees'] });
    const cards = made.cardSheets.flatMap((sheet) => sheet.cards).filter((card) => card.kind === 'deck');
    expect(cards).toHaveLength(48);
    expect(cards.slice(-3).map((card) => card.kind === 'deck' && [card.text, card.number])).toEqual([['Mending bikes', 46], ['Reading aloud', 47], ['Keeping bees', 48]]);
    expect(pagesOf('deck', made)).toBe(6);
  });

  it('are taken under the card text rules: cleaned, never empty, and 80 characters at most (IKI-39-R4)', () => {
    expect(withCustomCard(['Mending bikes'], '  Reading   aloud ')).toEqual({ ok: true, cards: ['Mending bikes', 'Reading aloud'] });
    expect(withCustomCard([], 'x'.repeat(120))).toEqual({ ok: false, cards: [] });
    expect(withCustomCard(['Mending bikes'], '   ')).toEqual({ ok: false, cards: ['Mending bikes'] });
    // The same card twice is kept once.
    expect(withCustomCard(['Mending bikes'], 'mending bikes')).toEqual({ ok: true, cards: ['Mending bikes'] });
  });
});

describe('tables', () => {
  it('are suggested for 9 or more players, so that each table has 4 to 6 (IKI-40-R25)', () => {
    expect([1, 4, 8, 9, 12, 13, 16].map(suggestedTables)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });

  it('share the players as evenly as they can', () => {
    expect(tableSizes(14, 3)).toEqual([5, 5, 4]);
    expect(tableSizes(4, 1)).toEqual([4]);
    expect(tableSizes(3, 4)).toEqual([1, 1, 1]);
  });

  it('each get a score sheet, and blank cards for a game of their own size (IKI-40-R26)', () => {
    const made = plan({ players: 14, tables: 3 });
    expect(made.tableSizes).toEqual([5, 5, 4]);
    expect([made.mats, made.scoreSheets]).toEqual([14, 3]);
    expect(made.blanks.needed).toBe(5 * 12 + 5 * 12 + 4 * 12);
    expect(made.blanks.printed).toBe(171);
  });
});

describe('the type on a card', () => {
  it('steps down for longer text, and never below the smallest step (IKI-36-R9)', () => {
    expect(cardTypeStep('Making music')).toBe('large');
    expect(cardTypeStep('Keeping things running behind the scenes')).toBe('medium');
    expect(cardTypeStep('x'.repeat(80))).toBe('small');
  });
});

describe('remembered options', () => {
  it('come back as they were saved (IKI-39-R8)', () => {
    const saved = { ...defaultPrintOptions('en-GB'), players: 7, ink: 'mono' as const, customCards: ['Mending bikes'] };
    expect(cleanPrintOptions(JSON.parse(JSON.stringify(saved)), 'en-US')).toEqual(saved);
  });

  it('are put right where they are not options at all', () => {
    const fallback = defaultPrintOptions('en-GB');
    expect(cleanPrintOptions(null, 'en-GB')).toEqual(fallback);
    expect(cleanPrintOptions('nonsense', 'en-GB')).toEqual(fallback);
    const odd = cleanPrintOptions({ paper: 'A3', players: 99, tables: 0, deckSize: 'huge', ink: 'sepia', cardBacks: 'yes', include: { deck: false }, customCards: ['ok', 7, 'x'.repeat(200)] }, 'en-GB');
    expect(odd).toEqual({ ...fallback, players: 16, tables: 1, include: { ...fallback.include, deck: false }, customCards: ['ok'] });
  });
});
