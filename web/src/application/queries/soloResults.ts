// What the results screens read. The rules are the domain's; this only passes them on, so that the screens
// need nothing from the domain but its types (IKI-30-R4).
import { soloCard, type CardSource, type SoloCard } from '@/domain/reflection/soloGame';
import { resultsOf, type SoloResults } from '@/domain/reflection/soloResults';
import type { Circle } from '@/domain/shared/circle';
import { diagramShape, drawableRegions, regionAt } from '@/domain/shared/diagramShape';

export { diagramShape, drawableRegions, regionAt };

/** The results of the cards kept so far. */
export function soloResults(cards: readonly SoloCard[]): SoloResults {
  return resultsOf(cards);
}

/** Results made from sample cards, for the gallery (IKI-51-R10). */
export function sampleResults(samples: readonly { text: string; circles: Circle[]; source?: CardSource }[]): SoloResults {
  return resultsOf(samples.map((sample, index) => soloCard(index + 1, sample.text, sample.source ?? 'deck', sample.circles)));
}
