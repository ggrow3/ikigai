// Requirements: IKI-58-R2, IKI-58-R4, IKI-58-R5, IKI-58-R12, IKI-58-R15, IKI-58-R17, IKI-58-R18, IKI-58-R20
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PatienceBestRepository } from '@/domain/reflection/patienceBest';
import { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import { seeded } from '@/domain/reflection/testSupport';
import type { Circle } from '@/domain/shared/circle';
import { providePorts } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { discardCard } from './discardCard';
import { giveUpPatience, keepPatienceCard, loadPatienceBest, putPatienceCardBack, startPatienceGame, takePatienceCard } from './patience';
import { undoLastCard } from './undoLastCard';

class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}
class MemoryBest implements PatienceBestRepository {
  turns: number | null = null;
  load() { return this.turns; }
  save(turns: number) { this.turns = turns; }
}

const all: Circle[] = ['love', 'good', 'needs', 'paid'];
const outIn5: Circle[][] = [['love', 'good'], ['love', 'needs'], ['good', 'paid'], ['needs', 'paid'], all];
let repository: MemoryRepository;
let best: MemoryBest;
const game = () => useSoloStore().game!;
const freeOf = (column: number) => game().patience!.columns[column]!.find((card) => card.free)!.place;
/** Plays a whole game that is out after the keeps given, taking from the columns in turn. */
function playOut(keeps: Circle[][]) {
  startPatienceGame();
  keeps.forEach((circles, turn) => {
    expect(takePatienceCard(freeOf(turn % 4))).toBeNull();
    expect(keepPatienceCard(circles)).toBeNull();
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  best = new MemoryBest();
  providePorts({ soloGames: repository, random: seeded(4), patienceBest: best });
});

describe('startPatienceGame', () => {
  it('replaces the saved game with a new game of Patience and saves it (IKI-58-R2)', () => {
    repository.saved = SoloGame.start('quick', seeded(1));
    startPatienceGame();
    expect(game().mode).toBe('patience');
    expect(game().deck).toHaveLength(20);
    expect(repository.saved).toBe(game());
  });
});

describe('taking a card and putting it back', () => {
  it('puts a free card on the table, refuses one that is not free, and saves (IKI-58-R4)', () => {
    startPatienceGame();
    const saves = repository.saves;
    expect(takePatienceCard(7)).toBe('NotFree');
    expect(repository.saves).toBe(saves);
    expect(takePatienceCard(9)).toBeNull();
    expect(game().patience!.table).toBe(9);
    expect(repository.saved!.patience!.table).toBe(9);
  });

  it('puts the card back and counts no turn (IKI-58-R5)', () => {
    startPatienceGame();
    takePatienceCard(9);
    expect(putPatienceCardBack()).toBeNull();
    expect(game().patience!.table).toBeNull();
    expect(game().patience!.turns).toBe(0);
  });
});

describe('keeping, discarding and undoing', () => {
  it('counts a turn and saves the game each time (IKI-58-R12, IKI-58-R20)', () => {
    startPatienceGame();
    takePatienceCard(freeOf(0));
    expect(keepPatienceCard(['love'])).toBeNull();
    takePatienceCard(freeOf(1));
    expect(discardCard()).toBeNull();
    expect(repository.saved!.patience!.turns).toBe(2);
    expect(repository.saved!.patience!.discardsLeft).toBe(2);
    expect(undoLastCard()).toBeNull();
    expect(repository.saved!.patience!.turns).toBe(1);
    expect(repository.saved!.patience!.discardsLeft).toBe(3);
  });

  it('passes on the rule that refused a keep', () => {
    startPatienceGame();
    expect(keepPatienceCard(['love'])).toBe('NoCardOnTable');
  });
});

describe('giveUpPatience', () => {
  it('ends the game as lost and saves it (IKI-58-R15)', () => {
    startPatienceGame();
    expect(giveUpPatience()).toBeNull();
    expect(game().patience!.outcome).toBe('lost');
    expect(repository.saved!.patience!.outcome).toBe('lost');
    expect(best.turns).toBeNull();
  });
});

describe('the best number of turns', () => {
  it('is kept when a game is won and none was kept (IKI-58-R17)', () => {
    playOut(outIn5);
    expect(game().patience!.outcome).toBe('won');
    expect(best.turns).toBe(5);
    expect(useSoloStore().patienceBest).toBe(5);
  });

  it('is replaced only by fewer turns (IKI-58-R17)', () => {
    best.turns = 9;
    playOut([['love'], ['good'], ...outIn5]);
    expect(best.turns).toBe(7);
    playOut([['love'], ['good'], ['needs'], ...outIn5]);
    expect(best.turns).toBe(7);
    expect(useSoloStore().patienceBest).toBe(7);
  });

  it('is read for the start screen (IKI-58-R18)', () => {
    expect(useSoloStore().patienceBest).toBeNull();
    best.turns = 6;
    loadPatienceBest();
    expect(useSoloStore().patienceBest).toBe(6);
  });

  it('is simply not kept where nothing can keep it', () => {
    providePorts({ soloGames: repository, random: seeded(4) });
    playOut(outIn5);
    expect(useSoloStore().patienceBest).toBe(5);
  });
});
