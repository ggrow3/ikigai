// Requirements: IKI-8-R1, IKI-4-R4, IKI-34-R5, IKI-34-R19
import { describe, expect, it } from 'vitest';
import { circles, type Circle } from './circle';
import { CircleSet } from './circleSet';

describe('CircleSet', () => {
  it('keeps its circles in the fixed order love, good, needs, paid, whatever order they were given in (IKI-4-R4)', () => {
    expect(CircleSet.of(['paid', 'love']).circles).toEqual(['love', 'paid']);
    expect(CircleSet.of(['paid', 'needs', 'good', 'love']).circles).toEqual(['love', 'good', 'needs', 'paid']);
  });

  it('has a key made of its circles joined in that order (IKI-8-R1)', () => {
    expect(CircleSet.of(['paid', 'love', 'good']).key).toBe('love+good+paid');
    expect(CircleSet.of(['needs']).key).toBe('needs');
  });

  it('counts a circle given twice once', () => {
    const set = CircleSet.of(['love', 'love', 'paid']);
    expect(set.circles).toEqual(['love', 'paid']);
    expect(set.count).toBe(2);
  });

  it('cannot be made with no circles (IKI-34-R5)', () => {
    expect(() => CircleSet.of([])).toThrow('A circle set needs at least one circle');
  });

  it('cannot be made with something that is not a circle (IKI-34-R5)', () => {
    expect(() => CircleSet.of(['love', 'luck' as Circle])).toThrow('luck is not a circle');
  });

  it('says whether it contains a circle', () => {
    const set = CircleSet.of(['good', 'needs']);
    expect(circles.map((c) => set.contains(c))).toEqual([false, true, true, false]);
  });

  it('is compared by value (IKI-34-R5)', () => {
    expect(CircleSet.of(['love', 'paid']).equals(CircleSet.of(['paid', 'love']))).toBe(true);
    expect(CircleSet.of(['love', 'paid']).equals(CircleSet.of(['love']))).toBe(false);
    expect(CircleSet.of(['love']).equals(CircleSet.of(['good']))).toBe(false);
  });

  it('cannot be changed after it is made (IKI-34-R5)', () => {
    const given: Circle[] = ['love'];
    const set = CircleSet.of(given);
    given.push('paid');
    expect(set.circles).toEqual(['love']);
    expect(Object.isFrozen(set)).toBe(true);
    expect(Object.isFrozen(set.circles)).toBe(true);
  });

  it('can be read back from its key', () => {
    expect(CircleSet.fromKey('love+good+paid').circles).toEqual(['love', 'good', 'paid']);
    expect(() => CircleSet.fromKey('')).toThrow();
    expect(() => CircleSet.fromKey('love+luck')).toThrow('luck is not a circle');
  });

  it('has 15 possible values', () => {
    expect(CircleSet.all()).toHaveLength(15);
    expect(new Set(CircleSet.all().map((s) => s.key)).size).toBe(15);
    expect(CircleSet.all().every((s) => s.count >= 1 && s.count <= 4)).toBe(true);
  });
});
