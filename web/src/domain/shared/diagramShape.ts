// The shape of the four-circle diagram (IKI-9-R1), and which region a point on it belongs to (IKI-9-R4).
// The solo results and the multiplayer reveal (IKI-23) both draw this shape.
import { circles, type Circle } from './circle';
import { CircleSet } from './circleSet';
import { Region } from './region';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const diagramShape: {
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly centres: Readonly<Record<Circle, Point>>;
} = Object.freeze({
  width: 730,
  height: 700,
  radius: 180,
  centres: Object.freeze({
    love: Object.freeze({ x: 365, y: 200 }),
    good: Object.freeze({ x: 238, y: 350 }),
    needs: Object.freeze({ x: 492, y: 350 }),
    paid: Object.freeze({ x: 365, y: 500 }),
  }),
});

/** The 13 regions that have an area on the diagram: every region except the opposite pairs (IKI-8-R4). */
export function drawableRegions(): Region[] {
  return CircleSet.all()
    .map((set) => ({ set, region: Region.from(set) }))
    .filter(({ region }) => !region.isOppositePair)
    .sort((a, b) => a.set.count - b.set.count)
    .map(({ region }) => region);
}

/** The key of the region at a point of the diagram, or null where there is no circle. */
export function regionAt(x: number, y: number): string | null {
  const { centres, radius } = diagramShape;
  const inside = circles.filter((c) => Math.hypot(x - centres[c].x, y - centres[c].y) <= radius);
  if (inside.length === 0) return null;
  const region = Region.from(CircleSet.of(inside));
  return region.isOppositePair ? null : region.key;
}
