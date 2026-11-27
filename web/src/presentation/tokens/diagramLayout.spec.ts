// Requirements: IKI-9-R2, IKI-9-R4, IKI-53-R5
import { describe, expect, it } from 'vitest';
import { diagramShape, drawableRegions, regionAt } from '@/application/queries/soloResults';
import type { Circle } from '@/domain/shared/circle';
import { contrast } from './contrast';
import { badgeCentre, diagramLayout } from './diagramLayout';
import { blend, circleTokens, textOnRegion, tokens } from './tokens';

const spots = Object.entries(diagramLayout.spots);

describe('the diagram layout', () => {
  it('has a spot for each of the 13 drawable regions and no other (IKI-9-R2)', () => {
    expect(Object.keys(diagramLayout.spots).sort()).toEqual(drawableRegions().map((r) => r.key).sort());
  });

  it('puts the centre of every badge inside its own region (IKI-9-R4)', () => {
    for (const [key, spot] of spots) {
      const { x, y } = badgeCentre(spot);
      expect(regionAt(x, y), key).toBe(key);
    }
  });

  it('puts every line of every label inside its own region (IKI-9-R2)', () => {
    for (const [key, spot] of spots)
      spot.lines.forEach((_, i) => expect(regionAt(spot.x, spot.y + i * diagramLayout.lineHeight), key).toBe(key));
  });

  it('keeps every badge inside the drawing', () => {
    for (const [, spot] of spots) {
      const { x, y } = badgeCentre(spot);
      expect(x - diagramLayout.badgeRadius).toBeGreaterThan(0);
      expect(x + diagramLayout.badgeRadius).toBeLessThan(diagramShape.width);
      expect(y + diagramLayout.badgeRadius).toBeLessThan(diagramShape.height);
    }
  });

  it('labels the four circles, Passion, Mission, Profession, Vocation and Ikigai (IKI-9-R2)', () => {
    const labels = spots.map(([, spot]) => spot.lines.join(' ')).filter((l) => l !== '');
    expect(labels).toEqual(['What you love', 'What you are good at', 'What the world needs', 'What you can be paid for',
      'Passion', 'Mission', 'Profession', 'Vocation', 'Ikigai']);
  });

  it('gives a badge alone to the three-circle regions', () => {
    for (const [key, spot] of spots) expect(spot.lines.length === 0, key).toBe(key.split('+').length === 3);
  });
});

describe('label colours', () => {
  it('reach 4.5 to 1 on the colour of every labelled region (IKI-53-R5)', () => {
    for (const [key, spot] of spots) {
      if (spot.lines.length === 0) continue;
      const circles = key.split('+') as Circle[];
      const background = blend(circles.map((c) => tokens[circleTokens[c].colour]));
      expect(contrast(tokens[textOnRegion(circles)], background), key).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('use the paired text colour on a circle on its own (IKI-53-R5)', () => {
    expect(textOnRegion(['good'])).toBe('colour.onCircle.good');
    expect(textOnRegion(['paid'])).toBe('colour.onCircle.paid');
  });
});
