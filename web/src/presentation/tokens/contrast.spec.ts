// Requirements: IKI-53-R5, IKI-53-R20
import { describe, expect, it } from 'vitest';
import { contrast } from './contrast';

describe('contrast', () => {
  it('is 21 between black and white and 1 between a colour and itself', () => {
    expect(contrast('#000000', '#ffffff')).toBe(21);
    expect(contrast('#2baa8a', '#2baa8a')).toBe(1);
  });

  it('does not depend on which colour is given first', () => {
    expect(contrast('#ffffff', '#000000')).toBe(21);
  });

  it('matches the figures measured for the prototype in IKI-53', () => {
    expect(contrast('#2baa8a', '#faf5ee')).toBe(2.68);
    expect(contrast('#f9c51d', '#faf5ee')).toBe(1.49);
    expect(contrast('#2a211c', '#2baa8a')).toBe(5.42);
    expect(contrast('#2a211c', '#e43f85')).toBe(4.01);
    expect(contrast('#2a211c', '#df5f1e')).toBe(4.35);
  });

  it('reads short and upper-case colours', () => {
    expect(contrast('#FFF', '#000')).toBe(21);
  });

  it('refuses text that is not a colour', () => {
    expect(() => contrast('red', '#ffffff')).toThrow('red is not a hex colour');
  });
});
