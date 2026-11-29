// The use cases of Sweep (IKI-59). Each asks the game for one change, and the game is saved when it accepts.
import { SoloGame, type RuleViolation } from '@/domain/reflection/soloGame';
import { isBetterSweep } from '@/domain/reflection/sweepBest';
import type { Circle } from '@/domain/shared/circle';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { changeSoloGame } from './changeSoloGame';

/** Starts a new game of Sweep. It replaces any saved game (IKI-59-R2). */
export function startSweepGame(): void {
  const game = SoloGame.startSweep();
  ports().soloGames.save(game);
  useSoloStore().replace(game);
}

/** Turns a face-down tile (IKI-59-R4, IKI-59-R7). The first one places the doubts and the cards (IKI-59-R3). */
export function turnSweepTile(tile: number): RuleViolation | null {
  return changeSoloGame((game) => game.turnTile(tile, ports().random));
}

/** Flags a face-down tile, or takes its flag off (IKI-59-R9). */
export function flagSweepTile(tile: number): RuleViolation | null {
  return changeSoloGame((game) => game.flagTile(tile));
}

/**
 * Keeps the card on the table in the circles chosen, or discards it when none are given (IKI-59-R5). When that
 * wins the game with fewer doubts turned than the best so far, that number is kept as the best (IKI-59-R15).
 */
export function decideSweepCard(circles: readonly Circle[] | null): RuleViolation | null {
  const refused = changeSoloGame((game) => (circles === null ? game.discardCurrent() : game.keepCurrent(circles)));
  const store = useSoloStore();
  const view = store.game?.sweep;
  if (refused === null && view?.outcome === 'won') {
    const kept = ports().sweepBest;
    const best = kept ? kept.load() : store.sweepBest;
    if (isBetterSweep(view.doubtsTurned, best)) {
      kept?.save(view.doubtsTurned);
      store.bestSweep(view.doubtsTurned);
    } else store.bestSweep(best);
  }
  return refused;
}

/** Reads the best result kept in the browser, for the start screen (IKI-59-R16). */
export function loadSweepBest(): void {
  const kept = ports().sweepBest;
  if (kept) useSoloStore().bestSweep(kept.load());
}
