import { circles, isCircle, type Circle } from './circle';

/**
 * The circles a card has been placed in. Never empty, always in the order love, good, needs, paid,
 * compared by value, and unchangeable once made (IKI-34-R5).
 */
export class CircleSet {
  readonly circles: readonly Circle[];

  private constructor(members: readonly Circle[]) {
    this.circles = Object.freeze([...members]);
    Object.freeze(this);
  }

  /** Makes a circle set from circles given in any order. Fails if none is given or one is not a circle. */
  static of(given: readonly Circle[]): CircleSet {
    for (const c of given) if (!isCircle(c)) throw new RangeError(`${String(c)} is not a circle`);
    if (given.length === 0) throw new RangeError('A circle set needs at least one circle');
    return new CircleSet(circles.filter((c) => given.includes(c)));
  }

  /** Reads a circle set back from its key, for example "love+paid". */
  static fromKey(key: string): CircleSet {
    return CircleSet.of(key === '' ? [] : (key.split('+') as Circle[]));
  }

  /** Every circle set there is: 15, from one circle alone to all four. */
  static all(): CircleSet[] {
    return Array.from({ length: 15 }, (_, i) => CircleSet.of(circles.filter((_, bit) => (i + 1) & (1 << bit))));
  }

  /** The circles joined in the fixed order. It identifies the region (IKI-8-R1). */
  get key(): string {
    return this.circles.join('+');
  }

  get count(): number {
    return this.circles.length;
  }

  contains(circle: Circle): boolean {
    return this.circles.includes(circle);
  }

  equals(other: CircleSet): boolean {
    return this.key === other.key;
  }
}
