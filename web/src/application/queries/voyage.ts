// What the screens of a voyage read (IKI-62). The rules and the remarks are the domain's; this only passes them
// on in the shape a screen needs, so that the screens need nothing from the domain but its types (IKI-30-R4).
import { prompts } from '@/data/prompts';
import type { Thread } from '@/data/threads';
import { SoloGame, type SoloResult } from '@/domain/reflection/soloGame';
import { islands, Voyage, voyageSizes, type VoyageResult } from '@/domain/reflection/voyage';
import { islandRemark, logbookOf, type IslandRemark, type Logbook, type LogbookRemark } from '@/domain/reflection/voyageRemarks';
import type { Circle } from '@/domain/shared/circle';
import { ports } from '../ports';

export type { IslandRemark, Logbook, LogbookRemark, Thread };

/** The dock: every card laid out, and what is aboard (IKI-62-R4 to IKI-62-R8). */
export interface DockView {
  stage: 'dock';
  cards: { text: string; aboard: boolean }[];
  /** The cards the player wrote, which are aboard. */
  own: string[];
  aboard: number;
  least: number;
  most: number;
  full: boolean;
  canCastOff: boolean;
}

/** An island: its circle and the one card it is asking about. Nothing of an earlier island is here (IKI-62-R14). */
export interface IslandView {
  stage: 'island';
  /** Which island, from 1, of how many. */
  island: number;
  islands: number;
  circle: Circle;
  /** The card being asked about, or null when the island is finished. */
  card: { text: string; own: boolean } | null;
  /** How many cards have been decided here, of how many aboard. */
  position: number;
  total: number;
  /** How many of them went into the circle. */
  inCircle: number;
  canUndo: boolean;
  /** What the game says of the island, once it is finished (IKI-62-R16). */
  remark: IslandRemark | null;
  /** Whether this is the last island, after which the voyage arrives. */
  last: boolean;
}

/** The card that came back, and the circles of the islands it missed (IKI-62-R18, IKI-62-R19). */
export interface CameBackView {
  stage: 'return';
  card: string;
  circles: Circle[];
}

/** The arrival: the kept cards for the diagram, and the logbook (IKI-62-R22). */
export interface ArrivalView {
  stage: 'arrived';
  cards: readonly { region: { key: string } }[];
  kept: number;
  logbook: Logbook;
}

export type VoyageView = DockView | IslandView | CameBackView | ArrivalView;

/** What to show of the game's voyage, or null when the game is not on one. */
export function voyageView(game: SoloGame | null): VoyageView | null {
  const voyage = game?.voyage;
  if (!game || !voyage) return null;
  if (voyage.stage === 'dock') {
    return {
      stage: 'dock',
      cards: voyage.dock.map((text) => ({ text, aboard: voyage.aboard.some((card) => card.text === text) })),
      own: voyage.aboard.filter((card) => card.own).map((card) => card.text),
      aboard: voyage.aboard.length, least: voyageSizes.least, most: voyageSizes.most, full: voyage.isFull, canCastOff: voyage.canCastOff,
    };
  }
  if (voyage.stage === 'return') return { stage: 'return', card: voyage.back ?? '', circles: islands.slice(0, voyage.island) };
  if (voyage.stage === 'arrived') return { stage: 'arrived', cards: game.cards, kept: game.cards.length, logbook: logbookOf(voyage) };

  const remark = islandRemark(voyage);
  const card = voyage.current;
  return {
    stage: 'island', island: voyage.island + 1, islands: islands.length, circle: voyage.circle,
    card: card ? { text: card.text, own: card.own } : null,
    position: voyage.at, total: voyage.aboard.length, inCircle: remark.wentIn, canUndo: voyage.canUndo,
    remark: voyage.islandFinished ? remark : null, last: voyage.island === islands.length - 1,
  };
}

/** How many cards are aboard a voyage that has not arrived, for the start screen (IKI-62-R3). Otherwise null. */
export function cardsAboard(game: SoloGame | null): number | null {
  const voyage = game?.voyage;
  return voyage && voyage.stage !== 'arrived' ? voyage.aboard.length : null;
}

/** One of the 16 prompts, chosen at random, as an idea for a card of the player's own (IKI-62-R6). Never the one already shown. */
export function questionIdea(shown: string | null = null): string {
  const all = (Object.keys(prompts) as Circle[]).flatMap((circle) => prompts[circle]).filter((question) => question !== shown);
  return all[Math.floor(ports().random.next() * all.length)]!;
}

/** Views of sample voyages, for the gallery (IKI-51-R10). */
export function sampleVoyages() {
  const dock = [
    'Making things with my hands', 'Teaching someone a skill', 'Leading a team', 'Solving a tricky puzzle', 'Making music',
    'Growing plants or food', 'Bringing people together', 'Caring for children', 'Fixing what is broken', 'Coaching someone to improve',
    'Negotiating a fair deal', 'Working with numbers', 'Telling stories', 'Looking after animals', 'Planning trips and events',
    'Listening when someone needs to talk', 'Building software or websites', 'Selling something I believe in', 'Making people laugh',
    'Explaining complicated ideas simply to people who are new to them, every day',
  ];
  // The order never changes, and the card that comes back is the last one left.
  const still = { next: () => 0.999999 };
  const step = (result: SoloResult): SoloGame => {
    if (!result.ok) throw new RangeError(result.code);
    return result.game;
  };
  const sail = (game: SoloGame, change: (voyage: Voyage) => VoyageResult) => step(game.sail(change));
  const aboard = (count: number) => dock.slice(0, count).reduce((game, card) => sail(game, (voyage) => voyage.takeAboard(card)), SoloGame.withVoyage(Voyage.onDock(dock)));
  /** Decides the cards of the island: each goes in unless its place among them is a multiple of `every`. */
  const visit = (game: SoloGame, every: number, cards = Infinity): SoloGame => {
    let now = game;
    for (let done = 0; now.voyage!.current && done < cards; done++) now = sail(now, (voyage) => voyage.decide(voyage.at % every !== 0));
    return now;
  };
  const view = <Kind extends VoyageView['stage']>(game: SoloGame, kind: Kind) => {
    const found = voyageView(game);
    if (found?.stage !== kind) throw new RangeError(kind);
    return found as Extract<VoyageView, { stage: Kind }>;
  };

  const own = sail(sail(aboard(7), (voyage) => voyage.writeCard('Restoring old bikes')), (voyage) => voyage.writeCard('Baking bread for the street'));
  const first = sail(own, (voyage) => voyage.castOff(still));
  const second = sail(visit(first, 4), (voyage) => voyage.sailOn(still));
  const third = sail(visit(second, 3), (voyage) => voyage.sailOn(still));
  const back = sail(visit(third, 2), (voyage) => voyage.sailOn(still));
  const fourth = visit(sail(back, (voyage) => voyage.takeBack(['love', 'needs'])), 3);

  return {
    dockEmpty: view(aboard(0), 'dock'),
    dockReady: view(own, 'dock'),
    dockFull: view(aboard(12), 'dock'),
    islandFirst: view(first, 'island'),
    islandLater: view(visit(third, 2, 4), 'island'),
    islandDone: view(visit(first, 4), 'island'),
    islandLast: view(fourth, 'island'),
    cameBack: view(back, 'return'),
    arrival: view(sail(fourth, (voyage) => voyage.sailOn(still)), 'arrived'),
  };
}
