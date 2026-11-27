// Requirements: IKI-34-R1 (ubiquitous language: Circle is one of love, good, needs, paid)
import { describe, expect, it } from 'vitest';
import { circles, isCircle } from './circle';

describe('Circle', () => {
  it('is one of love, good, needs and paid, in that order', () => {
    expect(circles).toEqual(['love', 'good', 'needs', 'paid']);
  });

  it('cannot be changed', () => {
    expect(Object.isFrozen(circles)).toBe(true);
  });

  it('can be told from other text', () => {
    expect(isCircle('needs')).toBe(true);
    expect(isCircle('Needs')).toBe(false);
    expect(isCircle('')).toBe(false);
    expect(isCircle(3)).toBe(false);
    expect(isCircle(undefined)).toBe(false);
  });
});
