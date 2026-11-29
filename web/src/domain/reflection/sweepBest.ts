/**
 * Where the best result of Sweep is kept: the fewest doubts turned in a game that was won (IKI-59-R15). None is a
 * clean sweep. It is kept in the browser only and is not part of the saved game. The infrastructure layer
 * implements it (IKI-34-R21).
 */
export interface SweepBestRepository {
  /** The fewest doubts turned so far, or null when no game has been won. */
  load(): number | null;
  save(doubtsTurned: number): void;
}

/** Whether a game won with this many doubts turned is the best so far (IKI-59-R15). */
export function isBetterSweep(doubtsTurned: number, best: number | null): boolean {
  return best === null || doubtsTurned < best;
}
