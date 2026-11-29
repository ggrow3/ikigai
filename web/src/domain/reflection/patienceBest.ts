/**
 * Where the best result of Patience is kept: the fewest turns a game was won in (IKI-58-R17). It is kept in the
 * browser only and is not part of the saved game. The infrastructure layer implements it (IKI-34-R21).
 */
export interface PatienceBestRepository {
  /** The fewest turns so far, or null when no game has been won. */
  load(): number | null;
  save(turns: number): void;
}

/** Whether a game won in this many turns is the best so far (IKI-58-R17). */
export function isBetterPatience(turns: number, best: number | null): boolean {
  return best === null || turns < best;
}
