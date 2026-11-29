// Requirements: IKI-59-R2, IKI-59-R3, IKI-59-R5, IKI-59-R7, IKI-59-R9, IKI-59-R15, IKI-59-R16
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import type { SweepBestRepository } from '@/domain/reflection/sweepBest';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { decideSweepCard, flagSweepTile, loadSweepBest, startSweepGame, turnSweepTile } from './sweep';

class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}
class MemoryBest implements SweepBestRepository {
  doubts: number | null = null;
  load() { return this.doubts; }
  save(doubtsTurned: number) { this.doubts = doubtsTurned; }
}

const texts = Array.from({ length: 17 }, (_, i) => `Card ${i}`);
const doubts = [1, 6, 19];
const cardTiles = Array.from({ length: 20 }, (_, i) => i).filter((at) => !doubts.includes(at));
let repository: MemoryRepository;
let best: MemoryBest;
const game = () => useSoloStore().game!;
/** Puts a placed game on the table, turns the doubts named, then turns and keeps every card. */
function win(turned: number[]) {
  useSoloStore().replace(SoloGame.sweepWith(texts, doubts));
  for (const at of turned) expect(turnSweepTile(at)).toBeNull();
  for (const at of cardTiles) {
    expect(turnSweepTile(at)).toBeNull();
    expect(decideSweepCard(['love'])).toBeNull();
  }
  expect(game().sweep!.outcome).toBe('won');
}

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  best = new MemoryBest();
  providePorts({ soloGames: repository, random: seeded(4), sweepBest: best });
});

describe('startSweepGame', () => {
  it('replaces the saved game with a new game of Sweep and saves it (IKI-59-R2)', () => {
    repository.saved = SoloGame.start('quick', seeded(1));
    startSweepGame();
    expect(game().mode).toBe('sweep');
    expect(game().sweep!.tiles).toHaveLength(20);
    expect(repository.saved).toBe(game());
  });
});

describe('turning, deciding and flagging', () => {
  it('places the doubts and the cards on the first turn, and saves each change (IKI-59-R3, IKI-59-R5)', () => {
    startSweepGame();
    expect(turnSweepTile(8)).toBeNull();
    expect(game().deck).toHaveLength(17);
    expect(repository.saved!.sweep!.table).toBe(8);
    expect(turnSweepTile(9)).toBe('CardOnTable');
    expect(decideSweepCard(null)).toBeNull();
    expect(repository.saved!.sweep!.tiles[8]!.state).toBe('turned');
    expect(decideSweepCard(['love'])).toBe('NoCardOnTable');
  });

  it('flags a tile and takes the flag off, and saves (IKI-59-R9)', () => {
    startSweepGame();
    expect(flagSweepTile(4)).toBeNull();
    expect(repository.saved!.sweep!.flagged).toBe(1);
    expect(turnSweepTile(4)).toBe('Flagged');
    expect(flagSweepTile(4)).toBeNull();
    expect(repository.saved!.sweep!.flagged).toBe(0);
  });

  it('saves what a doubt took (IKI-59-R7)', () => {
    useSoloStore().replace(SoloGame.sweepWith(texts, doubts));
    turnSweepTile(0);
    decideSweepCard(['love']);
    expect(turnSweepTile(1)).toBeNull();
    expect(repository.saved!.cards).toHaveLength(0);
    expect(repository.saved!.sweep!.loss).toEqual({ text: 'Card 0' });
  });
});

describe('the best result of Sweep', () => {
  it('is kept when a game is won and none was kept; a clean sweep is 0 (IKI-59-R15)', () => {
    win([]);
    expect(best.doubts).toBe(0);
    expect(useSoloStore().sweepBest).toBe(0);
  });

  it('is replaced only by fewer doubts turned (IKI-59-R15)', () => {
    best.doubts = 2;
    win([19]);
    expect(best.doubts).toBe(1);
    win([1, 6]);
    expect(best.doubts).toBe(1);
    expect(useSoloStore().sweepBest).toBe(1);
  });

  it('is not changed by a game that is lost (IKI-59-R15)', () => {
    best.doubts = 1;
    useSoloStore().replace(SoloGame.sweepWith(texts, doubts));
    for (const at of doubts) turnSweepTile(at);
    expect(game().sweep!.outcome).toBe('lost');
    expect(best.doubts).toBe(1);
  });

  it('is read for the start screen (IKI-59-R16)', () => {
    expect(useSoloStore().sweepBest).toBeNull();
    best.doubts = 0;
    loadSweepBest();
    expect(useSoloStore().sweepBest).toBe(0);
  });
});
