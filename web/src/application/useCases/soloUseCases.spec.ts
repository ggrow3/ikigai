// Requirements: IKI-10-R7, IKI-2-R3, IKI-2-R4, IKI-2-R5, IKI-4-R4, IKI-4-R5, IKI-4-R6, IKI-34-R20
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import { seeded } from '@/domain/reflection/testSupport';
import type { Circle } from '@/domain/shared/circle';
import { providePorts } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { discardCard } from './discardCard';
import { eraseSoloGame } from './eraseSoloGame';
import { keepCard } from './keepCard';
import { loadSoloGame } from './loadSoloGame';
import { startSoloGame } from './startSoloGame';

/** A repository that remembers what it was given, in memory. */
class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}

let repository: MemoryRepository;

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  providePorts({ soloGames: repository, random: seeded(4) });
});

/** Plays past any prompt cards until a deck card is on the table. */
function untilDeckCard() {
  while (useSoloStore().game!.current?.kind === 'prompt') discardCard();
}

describe('startSoloGame', () => {
  it('puts a new game on the table and saves it (IKI-2-R4)', () => {
    startSoloGame('quick');
    const game = useSoloStore().game!;
    expect(game.total).toBe(20);
    expect(game.position).toBe(0);
    expect(repository.saved).toBe(game);
  });

  it('replaces a saved game (IKI-2-R4)', () => {
    startSoloGame('quick');
    const first = repository.saved;
    startSoloGame('full');
    expect(repository.saved).not.toBe(first);
    expect(repository.saved!.total).toBe(45);
  });
});

describe('loadSoloGame', () => {
  it('brings back the saved game (IKI-2-R5)', () => {
    startSoloGame('quick');
    const saved = repository.saved;
    useSoloStore().replace(null);
    loadSoloGame();
    expect(useSoloStore().game).toBe(saved);
  });

  it('leaves nothing on the table when nothing is saved (IKI-2-R3)', () => {
    loadSoloGame();
    expect(useSoloStore().game).toBeNull();
  });
});

describe('keepCard', () => {
  it('keeps the card, deals the next and saves (IKI-4-R4, IKI-4-R6)', () => {
    startSoloGame('quick');
    untilDeckCard();
    const before = useSoloStore().game!;
    const saves = repository.saves;
    expect(keepCard(['paid', 'love'])).toBeNull();
    const game = useSoloStore().game!;
    expect(game.position).toBe(before.position + 1);
    expect(game.cards.at(-1)!.circles.key).toBe('love+paid');
    expect(repository.saved).toBe(game);
    expect(repository.saves).toBe(saves + 1);
  });

  it('names the rule that refused it, and changes and saves nothing', () => {
    startSoloGame('quick');
    untilDeckCard();
    const before = useSoloStore().game;
    const saves = repository.saves;
    expect(keepCard([])).toBe('CircleInvalid');
    expect(keepCard(['luck' as Circle])).toBe('CircleInvalid');
    expect(useSoloStore().game).toBe(before);
    expect(repository.saves).toBe(saves);
  });

  it('is refused when no game is on the table', () => {
    expect(keepCard(['love'])).toBe('NoCardOnTable');
    expect(repository.saves).toBe(0);
  });
});

describe('discardCard', () => {
  it('deals the next card without keeping anything, and saves (IKI-4-R5, IKI-4-R6)', () => {
    startSoloGame('quick');
    const saves = repository.saves;
    expect(discardCard()).toBeNull();
    const game = useSoloStore().game!;
    expect(game.position).toBe(1);
    expect(game.cards).toEqual([]);
    expect(repository.saved).toBe(game);
    expect(repository.saves).toBe(saves + 1);
  });

  it('is refused once the deck is finished, and when no game is on the table', () => {
    expect(discardCard()).toBe('NoCardOnTable');
    startSoloGame('quick');
    for (let i = 0; i < 20; i++) expect(discardCard()).toBeNull();
    const saves = repository.saves;
    expect(discardCard()).toBe('NoCardOnTable');
    expect(useSoloStore().game!.isDeckFinished).toBe(true);
    expect(repository.saves).toBe(saves);
  });
});

describe('eraseSoloGame', () => {
  it('erases the saved game and leaves nothing on the table (IKI-10-R7)', () => {
    startSoloGame('quick');
    untilDeckCard();
    keepCard(['love']);
    eraseSoloGame();
    expect(repository.saved).toBeNull();
    expect(useSoloStore().game).toBeNull();
    loadSoloGame();
    expect(useSoloStore().game).toBeNull();
  });

  it('does nothing wrong when there is no game', () => {
    eraseSoloGame();
    expect(repository.saved).toBeNull();
    expect(useSoloStore().game).toBeNull();
  });
});
