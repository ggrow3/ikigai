import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import type { SoloGame } from '@/domain/reflection/soloGame';
import type { SaveState } from '@/domain/reflection/soloGameRepository';

/**
 * Holds the solo game the screens show. A game is never changed in place, so the store only ever swaps one
 * game for the next, and only the use cases do that (IKI-34-R22).
 */
export const useSoloStore = defineStore('solo', () => {
  const game = shallowRef<SoloGame | null>(null);
  function replace(next: SoloGame | null) {
    game.value = next;
  }
  /** Whether the latest game has reached the server (IKI-11-R4). Always "saved" where nothing is sent. */
  const saveState = ref<SaveState>('saved');
  function saving(state: SaveState) {
    saveState.value = state;
  }
  /** The fewest turns a game of Patience was won in, or null (IKI-58-R18). */
  const patienceBest = ref<number | null>(null);
  function bestPatience(turns: number | null) {
    patienceBest.value = turns;
  }
  /** The fewest doubts turned in a game of Sweep that was won, or null (IKI-59-R16). */
  const sweepBest = ref<number | null>(null);
  function bestSweep(doubtsTurned: number | null) {
    sweepBest.value = doubtsTurned;
  }
  return { game, saveState, patienceBest, sweepBest, replace, saving, bestPatience, bestSweep };
});
