/** The four circles of the game, in the order they are always shown. */
export const circles = Object.freeze(['love', 'good', 'needs', 'paid'] as const);

/** One of love, good, needs, paid. */
export type Circle = (typeof circles)[number];

export function isCircle(value: unknown): value is Circle {
  return typeof value === 'string' && (circles as readonly string[]).includes(value);
}
