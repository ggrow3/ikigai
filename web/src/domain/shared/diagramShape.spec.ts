// Requirements: IKI-9-R1, IKI-9-R2, IKI-9-R4, IKI-8-R4
import { describe, expect, it } from 'vitest';
import { diagramShape, drawableRegions, regionAt } from './diagramShape';

describe('the diagram shape', () => {
  it('is four circles of radius 180 in a 730 by 700 space (IKI-9-R1)', () => {
    expect(diagramShape).toEqual({
      width: 730,
      height: 700,
      radius: 180,
      centres: { love: { x: 365, y: 200 }, good: { x: 238, y: 350 }, needs: { x: 492, y: 350 }, paid: { x: 365, y: 500 } },
    });
  });

  it('cannot be changed', () => {
    expect(Object.isFrozen(diagramShape)).toBe(true);
    expect(Object.isFrozen(diagramShape.centres)).toBe(true);
    expect(Object.isFrozen(diagramShape.centres.love)).toBe(true);
  });
});

describe('drawable regions', () => {
  it('are the 13 regions that have an area: all 15 except the opposite pairs (IKI-9-R2, IKI-8-R4)', () => {
    const keys = drawableRegions().map((r) => r.key);
    expect(keys).toEqual([
      'love', 'good', 'needs', 'paid',
      'love+good', 'love+needs', 'good+paid', 'needs+paid',
      'love+good+needs', 'love+good+paid', 'love+needs+paid', 'good+needs+paid',
      'love+good+needs+paid',
    ]);
    expect(keys).not.toContain('love+paid');
    expect(keys).not.toContain('good+needs');
  });

  it('carry the names of IKI-8', () => {
    const names = Object.fromEntries(drawableRegions().map((r) => [r.key, r.name]));
    expect(names['love+good']).toBe('Passion');
    expect(names['love+good+needs+paid']).toBe('Ikigai');
  });
});

describe('regionAt', () => {
  it('gives the region whose circles contain the point (IKI-9-R4)', () => {
    expect(regionAt(365, 92)).toBe('love');
    expect(regionAt(132, 332)).toBe('good');
    expect(regionAt(598, 332)).toBe('needs');
    expect(regionAt(365, 586)).toBe('paid');
    expect(regionAt(262, 232)).toBe('love+good');
    expect(regionAt(468, 232)).toBe('love+needs');
    expect(regionAt(262, 456)).toBe('good+paid');
    expect(regionAt(468, 456)).toBe('needs+paid');
    expect(regionAt(365, 266)).toBe('love+good+needs');
    expect(regionAt(365, 434)).toBe('good+needs+paid');
    expect(regionAt(289, 350)).toBe('love+good+paid');
    expect(regionAt(441, 350)).toBe('love+needs+paid');
    expect(regionAt(365, 350)).toBe('love+good+needs+paid');
  });

  it('gives nothing outside every circle', () => {
    expect(regionAt(0, 0)).toBeNull();
    expect(regionAt(729, 699)).toBeNull();
    expect(regionAt(365, 19)).toBeNull();
  });

  it('counts a point exactly on the edge of a circle as inside it', () => {
    expect(regionAt(365, 20)).toBe('love');
    expect(regionAt(58, 350)).toBe('good');
    expect(regionAt(57.9, 350)).toBeNull();
  });

  it('never gives an opposite pair, because they have no area (IKI-8-R4)', () => {
    for (let x = 0; x <= 730; x += 5)
      for (let y = 0; y <= 700; y += 5) {
        const key = regionAt(x, y);
        expect(key).not.toBe('love+paid');
        expect(key).not.toBe('good+needs');
      }
  });

  it('finds every drawable region somewhere on the diagram', () => {
    const found = new Set<string>();
    for (let x = 0; x <= 730; x += 5) for (let y = 0; y <= 700; y += 5) { const key = regionAt(x, y); if (key) found.add(key); }
    expect([...found].sort()).toEqual(drawableRegions().map((r) => r.key).sort());
  });
});
