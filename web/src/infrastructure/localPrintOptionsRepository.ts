import type { PrintOptionsRepository } from '@/domain/print/printOptionsRepository';
import type { PrintOptions } from '@/domain/print/printPlan';

export const printOptionsKey = 'ikigai-print-v1';

/** Keeps the print options in the browser's own storage. Nothing is sent anywhere (IKI-39-R8). */
export class LocalPrintOptionsRepository implements PrintOptionsRepository {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>) {}

  load(): unknown {
    try {
      const text = this.storage.getItem(printOptionsKey);
      return text === null ? null : JSON.parse(text);
    } catch {
      return null; // unreadable storage, or text that is not options: the same as nothing kept
    }
  }

  save(options: PrintOptions): void {
    try {
      this.storage.setItem(printOptionsKey, JSON.stringify(options));
    } catch {
      // Storage full or switched off. Printing goes on; the options are only not remembered.
    }
  }
}
