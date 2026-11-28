import type { SoloGame, SoloSnapshot } from './soloGame';

/** Where the solo game is kept between visits. The infrastructure layer implements it (IKI-34-R21). */
export interface SoloGameRepository {
  /** The saved game, or null if there is none or it cannot be read. */
  load(): SoloGame | null;
  save(game: SoloGame): void;
  remove(): void;
}

/** The copy of the solo game that the server keeps for this player (IKI-11-R2). Each call fails if the server cannot be reached. */
export interface SoloGameBackup {
  /** The game as the server has it, or null when it has none. */
  read(): Promise<unknown>;
  store(game: SoloSnapshot): Promise<void>;
  erase(): Promise<void>;
}

/** Whether the latest game has reached the server: it has, it is on its way, or it has not yet (IKI-11-R4). */
export type SaveState = 'saved' | 'saving' | 'unsaved';

/** What a repository that also saves to the server offers besides (IKI-11). */
export interface SoloGameSync {
  /**
   * Brings the browser's game and the server's game together when the application loads (IKI-11-R3). A game with
   * changes the server has not had wins and is sent (IKI-11-R5). Gives the server's game when that is the one to
   * show, and nothing when what the browser has stands.
   */
  refresh(): Promise<SoloGame | undefined>;
  /** Hears whether the latest game has reached the server. Gives back a function that stops listening. */
  onState(listener: (state: SaveState) => void): () => void;
}
