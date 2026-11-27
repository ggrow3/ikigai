import type { SoloGame } from './soloGame';

/** Where the solo game is kept between visits. The infrastructure layer implements it (IKI-34-R21). */
export interface SoloGameRepository {
  /** The saved game, or null if there is none or it cannot be read. */
  load(): SoloGame | null;
  save(game: SoloGame): void;
  remove(): void;
}
