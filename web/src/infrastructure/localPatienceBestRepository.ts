import type { PatienceBestRepository } from '@/domain/reflection/patienceBest';

export const patienceBestKey = 'ikigai-patience-best-v1';

/** Keeps the best result of Patience in the browser's own storage. Nothing is sent anywhere (IKI-58-R17). */
export class LocalPatienceBestRepository implements PatienceBestRepository {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}

  load(): number | null {
    try {
      const turns = Number(this.storage.getItem(patienceBestKey) ?? '');
      return Number.isInteger(turns) && turns >= 1 ? turns : null;
    } catch {
      return null; // unreadable storage: the same as no best yet
    }
  }

  save(turns: number): void {
    try {
      this.storage.setItem(patienceBestKey, String(turns));
    } catch {
      // Storage full or switched off. The best is only not remembered after the page closes.
    }
  }
}
