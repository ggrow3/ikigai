// What the game notices on a voyage (IKI-62-R24 to IKI-62-R28). Every remark is a fact worked out from the
// player's own decisions and from the threads of the deck cards. It is a calculation: it holds nothing and it gives
// no verdict. The screens put the remarks into words.
import { cardThreads, threads, type Thread } from '@/data/threads';
import { circles, type Circle } from '../shared/circle';
import type { CardAboard, Voyage } from './voyage';

/** How many cards must share a thread before the game says so of the cards aboard. */
const threadAboard = 3;
/** How many cards of a thread the dock must have held, and all been left, before the game says so. */
const threadLeft = 2;
/** How many cards a circle must hold before the game compares it with another circle. */
const comparable = 2;
/** How many remarks the logbook holds at most (IKI-62-R27). */
export const logbookLimit = 4;

/** A thread and how many cards share it. */
export interface ThreadCount {
  readonly thread: Thread;
  readonly count: number;
}

/** What the game says when an island is finished (IKI-62-R26). */
export interface IslandRemark {
  readonly circle: Circle;
  /** How many cards went into the island's circle, of how many aboard. */
  readonly wentIn: number;
  readonly of: number;
  /** The first card that went in, or null when none did. */
  readonly first: string | null;
  /** The thread that 3 or more of the cards that went in share, or null. */
  readonly thread: ThreadCount | null;
}

export type LogbookRemark =
  | { readonly kind: 'centre'; readonly cards: readonly string[] }
  | { readonly kind: 'nearest'; readonly card: string; readonly missed: Circle }
  | { readonly kind: 'neverTogether'; readonly first: Circle; readonly second: Circle }
  | { readonly kind: 'alwaysTogether'; readonly first: Circle; readonly second: Circle }
  | { readonly kind: 'thread'; readonly thread: Thread; readonly count: number; readonly of: number }
  | { readonly kind: 'nowhere'; readonly cards: readonly string[] }
  | { readonly kind: 'fullest'; readonly fullest: Circle; readonly most: number; readonly emptiest: Circle; readonly least: number };

/** What the game says when a voyage arrives (IKI-62-R22). */
export interface Logbook {
  /** At most four remarks, in the order of IKI-62-R27. */
  readonly remarks: readonly LogbookRemark[];
  /** The cards left on the dock, in the order of the dock. */
  readonly left: readonly string[];
  /** The thread whose every card was left on the dock, where the dock held 2 or more, or null (IKI-62-R28). */
  readonly leftThread: { readonly thread: Thread; readonly cards: readonly string[] } | null;
}

/** The remark about the island being visited, from the cards decided there so far. */
export function islandRemark(voyage: Voyage): IslandRemark {
  const went = voyage.aboard.slice(0, voyage.at).filter((card) => card.circles.includes(voyage.circle));
  return {
    circle: voyage.circle,
    wentIn: went.length,
    of: voyage.aboard.length,
    first: went[0]?.text ?? null,
    thread: strongestThread(went.map((card) => card.text), threadAboard),
  };
}

/** The logbook of a voyage: what it adds up to, and what was left behind. */
export function logbookOf(voyage: Voyage): Logbook {
  const aboard = voyage.aboard;
  const inCircle = (circle: Circle) => aboard.filter((card) => card.circles.includes(circle));
  const count = Object.fromEntries(circles.map((circle) => [circle, inCircle(circle).length])) as Record<Circle, number>;
  const remarks: LogbookRemark[] = [];

  // 1. The cards in all four circles, or else the first card that missed only one.
  const centre = aboard.filter((card) => card.circles.length === circles.length);
  const nearest = aboard.find((card) => card.circles.length === circles.length - 1);
  if (centre.length > 0) remarks.push({ kind: 'centre', cards: centre.map((card) => card.text) });
  else if (nearest) remarks.push({ kind: 'nearest', card: nearest.text, missed: circles.find((circle) => !nearest.circles.includes(circle))! });

  // 2. Two circles that share no card: the two that hold the most cards between them.
  const apart = pairs()
    .filter(([first, second]) => count[first] >= comparable && count[second] >= comparable && !aboard.some((card) => isIn(card, first) && isIn(card, second)))
    .sort(([a, b], [c, d]) => count[c] + count[d] - (count[a] + count[b]))[0];
  if (apart) remarks.push({ kind: 'neverTogether', first: apart[0], second: apart[1] });

  // 3. A circle whose every card is in another circle too: the fullest such circle.
  const inside = circles
    .flatMap((first) => circles.filter((second) => second !== first).map((second) => [first, second] as const))
    .filter(([first, second]) => count[first] >= comparable && inCircle(first).every((card) => isIn(card, second)))
    .sort(([a], [b]) => count[b] - count[a])[0];
  if (inside) remarks.push({ kind: 'alwaysTogether', first: inside[0], second: inside[1] });

  // 4. The thread that the most cards aboard share.
  const thread = strongestThread(aboard.map((card) => card.text), threadAboard);
  if (thread) remarks.push({ kind: 'thread', thread: thread.thread, count: thread.count, of: aboard.length });

  // 5. The cards that sailed along and went into no circle.
  const nowhere = aboard.filter((card) => card.circles.length === 0);
  if (nowhere.length > 0) remarks.push({ kind: 'nowhere', cards: nowhere.map((card) => card.text) });

  // 6. The fullest and the emptiest circle, where they differ.
  const most = Math.max(...circles.map((circle) => count[circle]));
  const least = Math.min(...circles.map((circle) => count[circle]));
  if (most > least) {
    remarks.push({ kind: 'fullest', fullest: circles.find((circle) => count[circle] === most)!, most, emptiest: circles.find((circle) => count[circle] === least)!, least });
  }

  const left = voyage.left;
  const leftWhole = threads
    .map((name) => ({ thread: name, onDock: voyage.dock.filter((card) => cardThreads[card] === name), cards: left.filter((card) => cardThreads[card] === name) }))
    .filter((found) => found.cards.length >= threadLeft && found.cards.length === found.onDock.length)
    .sort((a, b) => b.cards.length - a.cards.length)[0];

  return {
    remarks: remarks.slice(0, logbookLimit),
    left,
    leftThread: leftWhole ? { thread: leftWhole.thread, cards: leftWhole.cards } : null,
  };
}

const isIn = (card: CardAboard, circle: Circle) => card.circles.includes(circle);

/** Every two circles, each pair once, in the order of the circles. */
function pairs(): (readonly [Circle, Circle])[] {
  return circles.flatMap((first, index) => circles.slice(index + 1).map((second) => [first, second] as const));
}

/** The thread most of these cards share, when that many or more share it. Of two that are level the first is given. */
function strongestThread(texts: readonly string[], atLeast: number): ThreadCount | null {
  const found = threads
    .map((thread) => ({ thread, count: texts.filter((text) => cardThreads[text] === thread).length }))
    .filter((entry) => entry.count >= atLeast)
    .sort((a, b) => b.count - a.count)[0];
  return found ?? null;
}
