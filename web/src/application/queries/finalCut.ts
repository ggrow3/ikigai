// What the final cut screen reads (IKI-54-R10 to IKI-54-R12). The rule is the domain's; this only passes it on.
import { finalCutLimit, SoloGame, type FinalCutMissing } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';

export { finalCutLimit };
export type { FinalCutMissing };

export interface FinalCut {
  /** The cards in all four circles. */
  cards: { id: number; text: string }[];
  /** What these choices still lack, or null when the cut can be confirmed. */
  missing: (stays: readonly number[], least: Readonly<Record<number, Circle>>) => FinalCutMissing | null;
}

/** The final cut the game needs, or null when it needs none. */
export function finalCutOf(game: SoloGame | null): FinalCut | null {
  if (!game?.needsFinalCut) return null;
  return {
    cards: game.finalCutCards.map((card) => ({ id: card.id, text: card.text.value })),
    missing: (stays, least) => game.finalCutMissing(stays, least),
  };
}

/** A final cut made from sample cards, for the gallery (IKI-51-R10). */
export function sampleFinalCut(texts: readonly string[]): FinalCut {
  const all: Circle[] = ['love', 'good', 'needs', 'paid'];
  let game = SoloGame.withDeck('quick', texts.map((text) => ({ kind: 'deck', text })));
  for (const _ of texts) {
    const kept = game.keepCurrent(all);
    if (kept.ok) game = kept.game;
  }
  return finalCutOf(game) ?? { cards: [], missing: () => null };
}
