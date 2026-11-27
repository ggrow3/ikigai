import { defineStore } from 'pinia';
import { shallowRef } from 'vue';
import type { SoloGame } from '@/domain/reflection/soloGame';

/**
 * Holds the solo game the screens show. A game is never changed in place, so the store only ever swaps one
 * game for the next, and only the use cases do that (IKI-34-R22).
 */
export const useSoloStore = defineStore('solo', () => {
  const game = shallowRef<SoloGame | null>(null);
  function replace(next: SoloGame | null) {
    game.value = next;
  }
  return { game, replace };
});
