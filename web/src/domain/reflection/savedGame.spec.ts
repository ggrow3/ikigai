// @vitest-environment node
// Requirements: IKI-11-R6, IKI-28-R5
// The checks on a saved solo game exist in TypeScript and in C#. Both sides read shared/rule-cases.json.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cleanSavedGame, maxCards, maxDeckItems } from './savedGame';
import { SoloGame } from './soloGame';

const cases = (JSON.parse(readFileSync(fileURLToPath(new URL('../../../../shared/rule-cases.json', import.meta.url).href), 'utf8')) as {
  soloGames: { name: string; raw: unknown; clean: unknown }[];
}).soloGames;

const game = (deck: number, cards: number) => ({
  v: 1, phase: 'play', mode: 'full', pos: 0, nextId: cards + 1,
  deck: Array.from({ length: deck }, (_, i) => ({ kind: 'deck', text: `Card ${i}` })),
  cards: Array.from({ length: cards }, (_, i) => ({ id: i + 1, text: `Kept ${i + 1}`, source: 'own', circles: ['love'] })),
});

describe('a saved solo game', () => {
  it('has cases shared with the server', () => {
    expect(cases.length).toBeGreaterThanOrEqual(10);
  });

  it.each(cases)('$name (IKI-11-R6)', ({ raw, clean }) => {
    expect(cleanSavedGame(raw)).toEqual(clean);
  });

  it.each(cases.filter((item) => item.clean !== null))('once cleaned is not changed by cleaning again: $name', ({ raw }) => {
    const once = cleanSavedGame(raw);
    expect(cleanSavedGame(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it.each(cases.filter((item) => item.clean !== null))('once cleaned can be played on: $name', ({ raw }) => {
    const restored = SoloGame.restore(cleanSavedGame(raw));
    expect(restored).not.toBeNull();
    expect(restored!.cards.every((card) => card.text.value.length <= 80 && card.circles.count >= 1)).toBe(true);
    expect(restored!.position).toBeLessThanOrEqual(restored!.deck.length);
  });

  it('has at most 200 deck items and 500 cards (IKI-11-R6)', () => {
    expect(cleanSavedGame(game(maxDeckItems, maxCards))).not.toBeNull();
    expect(cleanSavedGame(game(maxDeckItems + 1, 1))).toBeNull();
    expect(cleanSavedGame(game(1, maxCards + 1))).toBeNull();
  });

  it.each([null, undefined, 'text', 7, true])('is never %s', (raw) => {
    expect(cleanSavedGame(raw)).toBeNull();
  });
});
