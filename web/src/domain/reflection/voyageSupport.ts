// What the tests of a voyage share: a dock that is always the same, a random source that leaves every order as it
// is, and a way to play a voyage from a list of answers (IKI-34-R12).
import type { Circle } from '../shared/circle';
import type { RandomSource } from '../shared/randomSource';
import { Voyage, type VoyageResult } from './voyage';

/** Twenty deck cards. Their threads: 4 making, 2 teaching, 3 leading, 2 thinking, 3 telling, 2 outdoors, 2 organising, 2 caring. */
export const testDock: readonly string[] = Object.freeze([
  'Making things with my hands', 'Fixing what is broken', 'Building software or websites', 'Working with tools and machines',
  'Teaching someone a skill', 'Coaching someone to improve',
  'Leading a team', 'Negotiating a fair deal', 'Selling something I believe in',
  'Solving a tricky puzzle', 'Working with numbers',
  'Making music', 'Telling stories', 'Making people laugh',
  'Growing plants or food', 'Looking after animals',
  'Bringing people together', 'Planning trips and events',
  'Caring for children', 'Listening when someone needs to talk',
]);

/** A random source that leaves a shuffled list in its order, and picks the last of a list. */
export const still: RandomSource = { next: () => 0.999999 };

/** The voyage a change gave, or an error naming the rule that refused it. */
export function done(result: VoyageResult): Voyage {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.voyage;
}

/** A voyage at the dock with these cards of the test dock aboard, in this order. */
export function atDock(cards: readonly string[]): Voyage {
  return cards.reduce((voyage, card) => done(voyage.takeAboard(card)), Voyage.onDock(testDock));
}

/** Decides every card left at the island being visited: a card goes in where its answers name the island's circle. */
export function visit(voyage: Voyage, answers: Readonly<Record<string, readonly Circle[]>>): Voyage {
  let now = voyage;
  while (now.current) now = done(now.decide((answers[now.current.text] ?? []).includes(now.circle)));
  return now;
}

/**
 * Casts off with the cards named in the answers and visits the islands, in an order that never changes. It stops
 * at the card that came back, which is the last card left on the dock.
 */
export function toTheReturn(answers: Readonly<Record<string, readonly Circle[]>>): Voyage {
  let voyage = done(atDock(Object.keys(answers)).castOff(still));
  for (let island = 0; island < 3; island++) voyage = done(visit(voyage, answers).sailOn(still));
  return voyage;
}

/** A whole voyage with these answers. The card that came back is let go. */
export function arrived(answers: Readonly<Record<string, readonly Circle[]>>): Voyage {
  return done(visit(done(toTheReturn(answers).letGo()), answers).sailOn(still));
}
