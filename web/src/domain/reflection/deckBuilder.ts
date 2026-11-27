// Builds the deck of a solo game (IKI-3). A domain service: it holds no state (IKI-34-R10).
import { deckCards } from '@/data/deck';
import { prompts } from '@/data/prompts';
import { circles, type Circle } from '../shared/circle';
import type { RandomSource } from '../shared/randomSource';

export type GameMode = 'quick' | 'full';

/** How many deck cards and prompt cards each mode deals (IKI-2-R2). */
export const gameModes: Readonly<Record<GameMode, { deckCards: number; prompts: number; total: number }>> = Object.freeze({
  quick: Object.freeze({ deckCards: 14, prompts: 6, total: 20 }),
  full: Object.freeze({ deckCards: 33, prompts: 12, total: 45 }),
});

/** One item of a dealt deck: a ready-made card, or a prompt whose answer becomes a card. */
export type DeckItem =
  | { readonly kind: 'deck'; readonly text: string }
  | { readonly kind: 'prompt'; readonly circle: Circle; readonly text: string };

/** A copy of the list in a random order. */
export function shuffle<T>(list: readonly T[], random: RandomSource): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random.next() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Draws the mode's number of deck cards without repeats, draws prompts evenly across the four circles with any
 * remainder from circles chosen at random, and shuffles them into one order (IKI-3-R2 to IKI-3-R4).
 */
export function buildDeck(mode: GameMode, random: RandomSource): readonly DeckItem[] {
  const counts = gameModes[mode];
  const cards: DeckItem[] = shuffle(deckCards, random).slice(0, counts.deckCards).map((text) => ({ kind: 'deck', text }));

  const unused = Object.fromEntries(circles.map((c) => [c, shuffle(prompts[c], random)])) as Record<Circle, string[]>;
  const drawn: DeckItem[] = [];
  const draw = (circle: Circle) => drawn.push({ kind: 'prompt', circle, text: unused[circle].pop()! });
  const evenRounds = Math.floor(counts.prompts / circles.length);
  for (let round = 0; round < evenRounds; round++) for (const circle of circles) draw(circle);
  while (drawn.length < counts.prompts) draw(shuffle(circles.filter((c) => unused[c].length > 0), random)[0]!);

  return Object.freeze(shuffle([...cards, ...drawn], random).map((item) => Object.freeze(item)));
}
