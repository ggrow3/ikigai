// Requirements: IKI-54-R4, IKI-54-R7, IKI-54-R10, IKI-54-R13, IKI-4-R6
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import { seeded } from '@/domain/reflection/testSupport';
import type { Circle } from '@/domain/shared/circle';
import { providePorts } from '../ports';
import { finalCutOf, sampleFinalCut } from '../queries/finalCut';
import { useSoloStore } from '../stores/soloStore';
import { chooseDuelCard } from './chooseDuelCard';
import { confirmFinalCut } from './confirmFinalCut';
import { discardCard } from './discardCard';
import { keepCard } from './keepCard';
import { offerSecondLook } from './offerSecondLook';

class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}

const all: Circle[] = ['love', 'good', 'needs', 'paid'];
let repository: MemoryRepository;
const game = () => useSoloStore().game!;
const put = (next: SoloGame) => useSoloStore().replace(next);

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  providePorts({ soloGames: repository, random: seeded(4) });
});

describe('chooseDuelCard', () => {
  it('puts the chosen card on the table and saves (IKI-54-R4, IKI-4-R6)', () => {
    put(SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A', duel: true }, { kind: 'deck', text: 'B' }]));
    expect(chooseDuelCard(1)).toBeNull();
    expect(game().current!.text).toBe('B');
    expect(repository.saved).toBe(game());
    expect(keepCard(['love'])).toBeNull();
    expect(game().position).toBe(2);
  });

  it('names the rule that refused it, and changes and saves nothing', () => {
    expect(chooseDuelCard(0)).toBe('NoCardOnTable');
    put(SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A' }, { kind: 'deck', text: 'B' }]));
    const before = game();
    expect(chooseDuelCard(0)).toBe('NoDuelOnTable');
    expect(game()).toBe(before);
    expect(repository.saves).toBe(0);
  });
});

describe('offerSecondLook', () => {
  it('puts a discarded card back on the table once the deck is finished, and saves (IKI-54-R7)', () => {
    put(SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A' }, { kind: 'deck', text: 'B' }]));
    discardCard();
    keepCard(['love']);
    expect(game().isDeckFinished).toBe(true);
    expect(offerSecondLook()).toBeNull();
    expect(game().secondLook!.text).toBe('A');
    expect(repository.saved).toBe(game());
  });

  it('is refused when no second look is due, and changes and saves nothing', () => {
    put(SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A' }, { kind: 'deck', text: 'B' }]));
    discardCard();
    const saves = repository.saves;
    expect(offerSecondLook()).toBe('NoSecondLook');
    expect(repository.saves).toBe(saves);
  });
});

describe('the final cut', () => {
  const five = () => {
    put(SoloGame.withDeck('quick', ['A', 'B', 'C', 'D', 'E'].map((text) => ({ kind: 'deck', text }))));
    for (let i = 0; i < 5; i++) keepCard(all);
  };

  it('is what the results screen reads while more than 3 cards are in all four circles (IKI-54-R10)', () => {
    expect(finalCutOf(null)).toBeNull();
    five();
    const cut = finalCutOf(game())!;
    expect(cut.cards).toEqual([{ id: 1, text: 'A' }, { id: 2, text: 'B' }, { id: 3, text: 'C' }, { id: 4, text: 'D' }, { id: 5, text: 'E' }]);
    expect(cut.missing([1, 2], {})).toBe('ChooseThree');
    expect(cut.missing([1, 2, 3], { 4: 'paid' })).toBe('ChooseCircle');
    expect(cut.missing([1, 2, 3], { 4: 'paid', 5: 'love' })).toBeNull();
  });

  it('is made, saved, and then no longer needed (IKI-54-R13)', () => {
    five();
    expect(confirmFinalCut([1, 2, 3], { 4: 'paid', 5: 'love' })).toBeNull();
    expect(game().cards.map((c) => c.circles.count)).toEqual([4, 4, 4, 3, 3]);
    expect(repository.saved).toBe(game());
    expect(finalCutOf(game())).toBeNull();
  });

  it('names what is missing, and changes and saves nothing', () => {
    five();
    const before = game();
    const saves = repository.saves;
    expect(confirmFinalCut([1, 2], {})).toBe('ChooseThree');
    expect(confirmFinalCut([1, 2, 3], {})).toBe('ChooseCircle');
    expect(game()).toBe(before);
    expect(repository.saves).toBe(saves);
  });

  it('has sample cards for the gallery', () => {
    expect(sampleFinalCut(['A', 'B', 'C', 'D']).cards.map((card) => card.text)).toEqual(['A', 'B', 'C', 'D']);
  });
});
