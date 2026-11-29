// @vitest-environment node
// Requirements: IKI-62-R25
import { describe, expect, it } from 'vitest';
import { deckCards } from './deck';
import { cardThreads, threads } from './threads';

describe('the threads of the deck cards', () => {
  it('are eight (IKI-62-R25)', () => {
    expect(threads).toEqual(['making', 'caring', 'teaching', 'leading', 'thinking', 'telling', 'outdoors', 'organising']);
  });

  it('give every deck card one thread, and nothing else a thread (IKI-62-R25)', () => {
    expect(Object.keys(cardThreads).sort()).toEqual([...deckCards].sort());
    for (const card of deckCards) expect(threads).toContain(cardThreads[card]);
  });

  it('are shared by the numbers of cards the ticket states (IKI-62-R25)', () => {
    const counts = Object.fromEntries(threads.map((thread) => [thread, deckCards.filter((card) => cardThreads[card] === thread).length]));
    expect(counts).toEqual({ making: 6, caring: 5, teaching: 3, leading: 6, thinking: 6, telling: 7, outdoors: 5, organising: 7 });
  });
});
