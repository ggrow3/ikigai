import { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';

/** The key the prototype saved under, so that the two agree (IKI-11). */
export const storageKey = 'ikigai-game-v1';

/** Keeps the solo game in the browser's own storage. Nothing is sent anywhere. */
export class LocalSoloGameRepository implements SoloGameRepository {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}

  load(): SoloGame | null {
    try {
      const text = this.storage.getItem(storageKey);
      return text === null ? null : SoloGame.restore(JSON.parse(text));
    } catch {
      return null; // unreadable storage or text that is not a saved game: the same as nothing saved
    }
  }

  save(game: SoloGame): void {
    try {
      this.storage.setItem(storageKey, JSON.stringify(game.toSnapshot()));
    } catch {
      // Storage full or switched off. The game goes on; it is only not remembered after the page closes.
    }
  }

  remove(): void {
    try {
      this.storage.removeItem(storageKey);
    } catch {
      // Nothing to do: there is nothing saved that could be read back.
    }
  }
}
