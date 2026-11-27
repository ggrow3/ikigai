// Where each region's label and count badge sit on the diagram, in the diagram's own 730 by 700 coordinates
// (IKI-9-R1, IKI-9-R2). These are positions in a drawing, not sizes on the page, so they are kept here beside
// the tokens instead of being tokens themselves.

export interface Spot {
  x: number;
  y: number;
  /** The label, one entry for each line. The three-circle regions have a badge only. */
  lines: string[];
  big?: boolean;
}

export const diagramLayout = {
  labelSize: 20,
  bigLabelSize: 31,
  lineHeight: 23,
  /** How far below the last line of a label its badge sits. */
  badgeDrop: 27,
  badgeRadius: 16,
  countSize: 16,
  /** How far outside the badge the focus ring is drawn. */
  ringGap: 5,
  spots: {
    'love': { x: 365, y: 86, lines: ['What you', 'love'] },
    'good': { x: 132, y: 326, lines: ['What you', 'are good at'] },
    'needs': { x: 598, y: 326, lines: ['What the', 'world needs'] },
    'paid': { x: 365, y: 580, lines: ['What you can', 'be paid for'] },
    'love+good': { x: 262, y: 228, lines: ['Passion'] },
    'love+needs': { x: 468, y: 228, lines: ['Mission'] },
    'good+paid': { x: 262, y: 452, lines: ['Profession'] },
    'needs+paid': { x: 468, y: 452, lines: ['Vocation'] },
    'love+good+needs': { x: 365, y: 266, lines: [] },
    'good+needs+paid': { x: 365, y: 434, lines: [] },
    'love+good+paid': { x: 289, y: 350, lines: [] },
    'love+needs+paid': { x: 441, y: 350, lines: [] },
    'love+good+needs+paid': { x: 365, y: 340, lines: ['Ikigai'], big: true },
  } as Record<string, Spot>,
};

/** The centre of a region's count badge. */
export function badgeCentre(spot: Spot): { x: number; y: number } {
  if (spot.lines.length === 0) return { x: spot.x, y: spot.y };
  return { x: spot.x, y: spot.y + (spot.lines.length - 1) * diagramLayout.lineHeight + diagramLayout.badgeDrop };
}
