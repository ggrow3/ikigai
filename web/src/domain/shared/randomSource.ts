/** Where the domain gets its random numbers, so that tests can supply fixed ones (IKI-34-R12). */
export interface RandomSource {
  /** A number from 0 up to, but not including, 1. */
  next(): number;
}
