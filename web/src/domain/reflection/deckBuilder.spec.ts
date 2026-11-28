// Requirements: IKI-2-R2, IKI-3-R1, IKI-3-R2, IKI-3-R3, IKI-3-R4, IKI-34-R10, IKI-34-R12
import { describe, expect, it } from 'vitest';
import { deckCards } from '@/data/deck';
import { friendPrompts } from '@/data/friendPrompts';
import { prompts } from '@/data/prompts';
import { circles } from '../shared/circle';
import { buildDeck, drawPrompts, gameModes, shuffle, type DeckItem } from './deckBuilder';
import { seeded } from './testSupport';

const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
const promptsOf = (deck: readonly DeckItem[]) => deck.filter((d) => d.kind === 'prompt');
const perCircle = (deck: readonly DeckItem[]) => circles.map((c) => promptsOf(deck).filter((d) => d.kind === 'prompt' && d.circle === c).length);

describe('the pool of cards', () => {
  it('holds 45 deck cards, 16 prompts with 4 for each circle, and 6 friend prompts (IKI-3-R1)', () => {
    expect(deckCards).toHaveLength(45);
    expect(new Set(deckCards).size).toBe(45);
    expect(circles.map((c) => prompts[c].length)).toEqual([4, 4, 4, 4]);
    expect(new Set(circles.flatMap((c) => prompts[c])).size).toBe(16);
    expect(friendPrompts).toHaveLength(6);
  });
});

describe('game modes', () => {
  it('are a Quick game of 16 deck cards and 4 prompts and a Full game of 37 and 8 (IKI-2-R2)', () => {
    expect(gameModes.quick).toEqual({ deckCards: 16, prompts: 4, total: 20 });
    expect(gameModes.full).toEqual({ deckCards: 37, prompts: 8, total: 45 });
  });
});

describe('buildDeck', () => {
  it('gives a Quick game 20 items, 4 of them prompts, one for each circle (IKI-3-R2, IKI-3-R3)', () => {
    for (const seed of seeds) {
      const deck = buildDeck('quick', seeded(seed));
      expect(deck).toHaveLength(20);
      expect(promptsOf(deck)).toHaveLength(4);
      expect(perCircle(deck)).toEqual([1, 1, 1, 1]);
    }
  });

  it('gives a Full game 45 items, 8 of them prompts, two for each circle (IKI-3-R3)', () => {
    for (const seed of seeds) {
      const deck = buildDeck('full', seeded(seed));
      expect(deck).toHaveLength(45);
      expect(promptsOf(deck)).toHaveLength(8);
      expect(perCircle(deck)).toEqual([2, 2, 2, 2]);
    }
  });

  it('never repeats a deck card or a prompt, and takes them only from the pool (IKI-3-R2)', () => {
    for (const seed of seeds) {
      const deck = buildDeck('full', seeded(seed));
      const texts = deck.map((d) => d.text);
      expect(new Set(texts).size).toBe(texts.length);
      for (const item of deck) {
        if (item.kind === 'deck') expect(deckCards).toContain(item.text);
        else expect(prompts[item.circle]).toContain(item.text);
      }
    }
  });

  it('fills the two extra prompts of a draw of 6 from circles chosen at random, not always the same ones (IKI-3-R3)', () => {
    const spreads = new Set(seeds.map((seed) => perCircle(drawPrompts(6, seeded(seed))).join('')));
    expect(spreads.size).toBeGreaterThan(4);
    for (const circle of [0, 1, 2, 3]) expect([...spreads].some((s) => Number(s[circle]) > 1)).toBe(true);
    for (const seed of seeds) {
      const drawn = drawPrompts(6, seeded(seed));
      expect(drawn).toHaveLength(6);
      for (const n of perCircle(drawn)) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(3);
      }
    }
  });

  it('mixes prompts in among the deck cards rather than putting them at one end (IKI-3-R4)', () => {
    const firstIsPrompt = seeds.filter((seed) => buildDeck('quick', seeded(seed))[0]!.kind === 'prompt').length;
    expect(firstIsPrompt).toBeGreaterThan(20);
    expect(firstIsPrompt).toBeLessThan(120);
  });

  it('gives the same deck for the same random numbers and a different one for others (IKI-34-R12)', () => {
    expect(buildDeck('quick', seeded(7))).toEqual(buildDeck('quick', seeded(7)));
    expect(buildDeck('quick', seeded(7))).not.toEqual(buildDeck('quick', seeded(8)));
  });

  it('draws different deck cards from game to game (IKI-3-R2)', () => {
    const seen = new Set(seeds.flatMap((seed) => buildDeck('quick', seeded(seed)).filter((d) => d.kind === 'deck').map((d) => d.text)));
    expect(seen.size).toBe(45);
  });

  it('gives a deck that cannot be changed (IKI-3-R4)', () => {
    const deck = buildDeck('quick', seeded(1));
    expect(Object.isFrozen(deck)).toBe(true);
    expect(Object.isFrozen(deck[0])).toBe(true);
  });
});

describe('shuffle', () => {
  it('keeps every item exactly once and leaves the list it was given alone', () => {
    const given = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = shuffle(given, seeded(3));
    expect([...shuffled].sort()).toEqual(given);
    expect(given).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffled).not.toEqual(given);
  });

  it('puts each item in each place about equally often', () => {
    const firsts = [0, 0, 0];
    for (const seed of Array.from({ length: 3000 }, (_, i) => i)) firsts[shuffle([0, 1, 2], seeded(seed))[0]!]!++;
    for (const n of firsts) {
      expect(n).toBeGreaterThan(900);
      expect(n).toBeLessThan(1100);
    }
  });
});
