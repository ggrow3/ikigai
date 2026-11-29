import type { SweepBestRepository } from '@/domain/reflection/sweepBest';

export const sweepBestKey = 'ikigai-sweep-best-v1';

/** Keeps the best result of Sweep in the browser's own storage. Nothing is sent anywhere (IKI-59-R15). */
export class LocalSweepBestRepository implements SweepBestRepository {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}

  load(): number | null {
    try {
      const text = this.storage.getItem(sweepBestKey);
      const doubts = text === null || text === '' ? NaN : Number(text);
      return Number.isInteger(doubts) && doubts >= 0 ? doubts : null;
    } catch {
      return null; // unreadable storage: the same as no best yet
    }
  }

  save(doubtsTurned: number): void {
    try {
      this.storage.setItem(sweepBestKey, String(doubtsTurned));
    } catch {
      // Storage full or switched off. The best is only not remembered after the page closes.
    }
  }
}
