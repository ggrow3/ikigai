// Builds the deck of a solo game (IKI-3). A domain service: it holds no state (IKI-34-R10).
import { deckCards } from '@/data/deck';
import { prompts } from '@/data/prompts';
import { circles, type Circle } from '../shared/circle';
import type { RandomSource } from '../shared/randomSource';

export type GameMode = 'quick' | 'full';

/** How many deck cards and prompt cards each mode deals (IKI-2-R2). */
export const gameModes: Readonly<Record<GameMode, { deckCards: number; prompts: number; total: number }>> = Object.freeze({
  quick: Object.freeze({ deckCards: 16, prompts: 4, total: 20 }),
  full: Object.freeze({ deckCards: 37, prompts: 8, total: 45 }),
});

/** One item of a dealt deck: a ready-made card, or a prompt whose answer becomes a card. */
export type DeckItem =
  | { readonly kind: 'deck'; readonly text: string; /** This card and the next one are a duel (IKI-54). */ readonly duel?: true }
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
 * Draws prompts evenly across the four circles, with any remainder from circles chosen at random that still have
 * unused prompts (IKI-3-R3). A count above the pool gives the whole pool.
 */
export function drawPrompts(count: number, random: RandomSource): DeckItem[] {
  const unused = Object.fromEntries(circles.map((c) => [c, shuffle(prompts[c], random)])) as Record<Circle, string[]>;
  const wanted = Math.min(count, circles.reduce((sum, c) => sum + unused[c].length, 0));
  const drawn: DeckItem[] = [];
  const draw = (circle: Circle) => drawn.push({ kind: 'prompt', circle, text: unused[circle].pop()! });
  const evenRounds = Math.floor(wanted / circles.length);
  for (let round = 0; round < evenRounds; round++) for (const circle of circles) draw(circle);
  while (drawn.length < wanted) draw(shuffle(circles.filter((c) => unused[c].length > 0), random)[0]!);
  return drawn;
}

/**
 * Draws the mode's number of deck cards without repeats and its number of prompts, and shuffles them into one
 * order (IKI-3-R2 to IKI-3-R4).
 */
export function buildDeck(mode: GameMode, random: RandomSource): readonly DeckItem[] {
  const counts = gameModes[mode];
  const cards: DeckItem[] = shuffle(deckCards, random).slice(0, counts.deckCards).map((text) => ({ kind: 'deck', text }));
  const drawn = drawPrompts(counts.prompts, random);

  return markDuels(shuffle([...cards, ...drawn], random), duelPairs[mode], random);
}

/** How many pairs of deck cards each mode marks as duels (IKI-54-R1). */
export const duelPairs: Readonly<Record<GameMode, number>> = Object.freeze({ quick: 2, full: 4 });

/**
 * Marks pairs of neighbouring deck cards as duels, chosen at random, with no card in two pairs (IKI-54-R1). The
 * first card of a pair carries the mark. A deck with too few pairs gets as many as it has (IKI-54-R2). The order
 * of the deck is not changed.
 */
export function markDuels(deck: readonly DeckItem[], pairs: number, random: RandomSource): readonly DeckItem[] {
  const places = deck.map((_, i) => i).filter((i) => deck[i]!.kind === 'deck' && deck[i + 1]?.kind === 'deck');
  const take = (order: readonly number[], limit: number) => {
    const starts: number[] = [];
    for (const place of order) if (starts.length < limit && starts.every((start) => Math.abs(start - place) > 1)) starts.push(place);
    return starts;
  };
  let starts = take(shuffle(places, random), pairs);
  // A pair taken from the middle of a run can leave no room for another. Then every pair there is, from the left,
  // is found, and the ones to mark are drawn from those.
  if (starts.length < pairs) starts = shuffle(take(places, places.length), random).slice(0, pairs);
  return Object.freeze(deck.map((item, i): DeckItem => {
    if (item.kind === 'prompt') return Object.freeze({ kind: 'prompt', circle: item.circle, text: item.text });
    return Object.freeze(starts.includes(i) ? { kind: 'deck', text: item.text, duel: true } : { kind: 'deck', text: item.text });
  }));
}
