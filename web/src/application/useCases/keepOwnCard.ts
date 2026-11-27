import type { RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { changeSoloGame } from './changeSoloGame';

/** Keeps a card the player wrote. The card on the table stays where it is (IKI-5-R6). */
export function keepOwnCard(text: string, circles: readonly Circle[]): RuleViolation | null {
  return changeSoloGame((game) => game.keepOwn(text, circles));
}
