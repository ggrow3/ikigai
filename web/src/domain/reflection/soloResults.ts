// What a solo game's kept cards add up to: the cards of each region, the lead sentence to show, and the
// sections of the written summary (IKI-8, IKI-10). It is worked out from the cards and holds nothing of its own.
import type { Circle } from '../shared/circle';
import { CircleSet } from '../shared/circleSet';
import { Region } from '../shared/region';
import type { CardSource, SoloCard } from './soloGame';

/** Who wrote a card, when it did not come from the deck (IKI-10-R3). */
export type CardTag = 'yours' | 'friend' | null;

export function tagOf(source: CardSource): CardTag {
  if (source === 'friend') return 'friend';
  return source === 'own' || source === 'prompt' ? 'yours' : null;
}

export interface ResultCard {
  readonly id: number;
  readonly text: string;
  readonly tag: CardTag;
}

/** The cards that landed in one region. */
export interface RegionGroup {
  readonly region: Region;
  readonly circles: readonly Circle[];
  readonly cards: readonly ResultCard[];
}

/** Which sentence opens the results, and the figures it needs (IKI-10-R4 to IKI-10-R6). */
export type Lead =
  | { readonly kind: 'nothingKept' }
  | { readonly kind: 'ikigai'; readonly count: number }
  | { readonly kind: 'fullestOverlap'; readonly region: Region; readonly count: number }
  | { readonly kind: 'noOverlap' };

export type SectionId = 'ikigai' | 'twoCircles' | 'oneCircleAway' | 'nearlyThere' | 'oneCircleSoFar';

export interface SummarySection {
  readonly id: SectionId;
  readonly groups: readonly RegionGroup[];
}

export interface SoloResults {
  /** How many cards were kept. */
  readonly total: number;
  /** Every region by its key, the empty ones too. */
  readonly groups: ReadonlyMap<string, RegionGroup>;
  readonly lead: Lead;
  readonly sections: readonly SummarySection[];
}

const ikigaiKey = 'love+good+needs+paid';

/** The sections of the summary and their regions, in the order they are always shown (IKI-10-R1). */
const sectionOrder: readonly { id: SectionId; keys: readonly string[] }[] = [
  { id: 'ikigai', keys: [ikigaiKey] },
  { id: 'twoCircles', keys: ['love+good', 'love+needs', 'good+paid', 'needs+paid'] },
  { id: 'oneCircleAway', keys: ['love+good+needs', 'love+good+paid', 'love+needs+paid', 'good+needs+paid'] },
  { id: 'nearlyThere', keys: ['love+paid', 'good+needs'] },
  { id: 'oneCircleSoFar', keys: ['love', 'good', 'needs', 'paid'] },
];

export function resultsOf(cards: readonly SoloCard[]): SoloResults {
  const groups = new Map<string, RegionGroup>();
  for (const { keys } of sectionOrder)
    for (const key of keys) {
      const set = CircleSet.fromKey(key);
      const mine = cards.filter((card) => card.region.key === key)
        .map((card) => Object.freeze({ id: card.id, text: card.text.value, tag: tagOf(card.source) }));
      groups.set(key, Object.freeze({ region: Region.from(set), circles: set.circles, cards: Object.freeze(mine) }));
    }

  const sections = sectionOrder
    .map(({ id, keys }) => ({ id, groups: keys.map((key) => groups.get(key)!).filter((g) => id === 'ikigai' || g.cards.length > 0) }))
    .filter((section) => section.groups.length > 0)
    .map((section) => Object.freeze({ id: section.id, groups: Object.freeze(section.groups) }));

  return Object.freeze({ total: cards.length, groups, lead: leadOf(cards.length, groups), sections: Object.freeze(sections) });
}

function leadOf(total: number, groups: ReadonlyMap<string, RegionGroup>): Lead {
  if (total === 0) return { kind: 'nothingKept' };
  const ikigai = groups.get(ikigaiKey)!.cards.length;
  if (ikigai > 0) return { kind: 'ikigai', count: ikigai };
  // The overlap with the most cards; of two with the same number, the one with more circles (IKI-10-R5).
  let best: RegionGroup | null = null;
  for (const group of groups.values()) {
    if (group.circles.length < 2 || group.cards.length === 0) continue;
    if (!best || group.cards.length > best.cards.length || (group.cards.length === best.cards.length && group.circles.length > best.circles.length))
      best = group;
  }
  return best ? { kind: 'fullestOverlap', region: best.region, count: best.cards.length } : { kind: 'noOverlap' };
}
