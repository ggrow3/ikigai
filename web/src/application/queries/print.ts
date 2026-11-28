// What the print page asks of the Print context (IKI-36 to IKI-39), with the card data and the allocation of
// IKI-19 supplied to it, so that the Print context needs nothing from the Match context.
import { deckCards } from '@/data/deck';
import { prompts } from '@/data/prompts';
import { allocationFor } from '@/domain/match/variant';
import { cardsPerSheet, cardTypeStep, deckSizes, manyPages, planPrint, playerRange, tableRange, tokensPerPage, type PrintOptions, type PrintPlan } from '@/domain/print/printPlan';
import { circles } from '@/domain/shared/circle';
import { CircleSet } from '@/domain/shared/circleSet';
import { Region } from '@/domain/shared/region';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

export { cardsPerSheet, cardTypeStep, deckSizes, manyPages, playerRange, tableRange, tokensPerPage };

/** How many cards each player writes in a game of that many players (IKI-19, IKI-40). None in a game of one. */
export function cardsEachFor(players: number): number {
  return allocationFor(players)?.cardsEach ?? 0;
}

/** How many blank cards a player takes for each other player at a table of that size (IKI-38-R4). */
export function cardsPerOtherPlayer(players: number): number {
  return allocationFor(players)?.perSubject ?? 0;
}

/** The whole print set for the options (IKI-39-R2). */
export function printPlanFor(options: PrintOptions): PrintPlan {
  return planPrint(options, { deck: deckCards, prompts, cardsEach: cardsEachFor });
}

/** The cards the host wrote in their solo game, which they may print as custom cards (IKI-39-R5). */
export function soloCardsToPrint(): string[] {
  const game = useSoloStore().game ?? ports().soloGames.load();
  return (game?.cards ?? []).filter((card) => card.source === 'own' || card.source === 'prompt').map((card) => card.text.value);
}

/** Every region of the diagram with the circles that make it, for the key on the play mat and the rules sheet (IKI-37-R1, IKI-38-R7). */
export function regionKey(): { circles: readonly (typeof circles)[number][]; name: string; note: string }[] {
  const sets: (typeof circles)[number][][] = [];
  for (let mask = 1; mask < 1 << circles.length; mask++) sets.push(circles.filter((_, index) => mask & (1 << index)));
  return sets.sort((a, b) => a.length - b.length).map((set) => {
    const region = Region.from(CircleSet.of(set));
    return { circles: set, name: region.name, note: region.note };
  });
}
