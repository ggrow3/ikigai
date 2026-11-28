import { cleanSavedGame } from '@/domain/reflection/savedGame';
import { SoloGame } from '@/domain/reflection/soloGame';
import type { SaveState, SoloGameBackup, SoloGameRepository, SoloGameSync } from '@/domain/reflection/soloGameRepository';

/** Runs something later. Gives back a function that cancels it. Tests move time by hand. */
export interface Timer {
  after(ms: number, run: () => void): () => void;
}

/** Where it is noted that the browser has a change the server has not had: "changed" or "erased". */
export const unsavedKey = 'ikigai-game-v1-unsaved';

/** How long a change waits for others before it is sent, and how long each new try waits after a failure. */
export const saveDelay = 1000;
export const retryDelays = [2000, 4000, 8000, 16000, 30000];

/**
 * Keeps the solo game in the browser at once, and sends it to the server soon after (IKI-11-R1). Changes that come
 * close together go as one request. If the server cannot be reached the browser's copy stands, the state says
 * "unsaved", and it is tried again with growing waits until it gets through (IKI-11-R4). A note in the browser's
 * storage says that a change is still owed, so that it is sent after a reload too (IKI-11-R5).
 */
export class SyncedSoloGameRepository implements SoloGameRepository, SoloGameSync {
  private readonly listeners = new Set<(state: SaveState) => void>();
  private state: SaveState = 'saved';
  private cancel: (() => void) | null = null;
  private sending = false;
  private failures = 0;
  /** Rises with every change, so that a send can tell whether it sent the latest. */
  private revision = 0;
  /** The latest game, kept here too in case the browser's storage is switched off. */
  private latest: SoloGame | null | undefined;

  constructor(
    private readonly local: SoloGameRepository,
    private readonly backup: SoloGameBackup,
    private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    private readonly timer: Timer,
  ) {}

  load(): SoloGame | null {
    return this.local.load();
  }

  save(game: SoloGame): void {
    this.local.save(game);
    this.changed(game);
  }

  /** Erases the game here and on the server (IKI-11-R9). */
  remove(): void {
    this.local.remove();
    this.changed(null);
  }

  onState(listener: (state: SaveState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  async refresh(): Promise<SoloGame | undefined> {
    if (this.owed()) {
      // The browser has changes the server has not had: they win, and are sent (IKI-11-R5).
      this.tell(this.state === 'saved' ? 'saving' : this.state);
      this.sendAfter(0);
      return undefined;
    }
    const before = this.revision;
    let fetched: unknown;
    try {
      fetched = await this.backup.read();
    } catch {
      return undefined; // The server cannot be reached: what the browser has stands.
    }
    if (this.revision !== before || this.owed()) return undefined; // The player has moved on meanwhile.
    const here = this.local.load();
    if (fetched === null) {
      if (here) this.changed(here); // A game the server has never had, such as one from before saving existed.
      return undefined;
    }
    const cleaned = cleanSavedGame(fetched);
    const there = cleaned && SoloGame.restore(cleaned);
    if (!there || (here && JSON.stringify(here.toSnapshot()) === JSON.stringify(there.toSnapshot()))) return undefined;
    this.local.save(there);
    return there;
  }

  private changed(game: SoloGame | null): void {
    this.latest = game;
    this.revision++;
    try {
      this.storage.setItem(unsavedKey, game ? 'changed' : 'erased');
    } catch {
      // Storage full or switched off: the change is still sent while the page is open.
    }
    if (this.state === 'saved') this.tell('saving');
    this.sendAfter(saveDelay);
  }

  private owed(): boolean {
    try {
      return this.storage.getItem(unsavedKey) !== null;
    } catch {
      return this.latest !== undefined;
    }
  }

  /** Arranges one send. A send that is already arranged takes the later changes with it. */
  private sendAfter(ms: number): void {
    if (this.cancel || this.sending) return;
    this.cancel = this.timer.after(ms, () => {
      this.cancel = null;
      void this.send();
    });
  }

  private async send(): Promise<void> {
    const sent = this.revision;
    const game = this.latest !== undefined ? this.latest : this.local.load();
    this.sending = true;
    try {
      if (game) await this.backup.store(game.toSnapshot());
      else await this.backup.erase();
    } catch {
      this.sending = false;
      this.failures++;
      this.tell('unsaved');
      this.sendAfter(retryDelays[Math.min(this.failures, retryDelays.length) - 1]!);
      return;
    }
    this.sending = false;
    this.failures = 0;
    if (this.revision !== sent) return this.sendAfter(saveDelay); // A change came while this one was on its way.
    try {
      this.storage.removeItem(unsavedKey);
    } catch {
      // Nothing was noted that could be read back.
    }
    this.tell('saved');
  }

  private tell(state: SaveState): void {
    if (state === this.state) return;
    this.state = state;
    for (const listener of [...this.listeners]) listener(state);
  }
}
