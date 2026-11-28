import type { RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { changeSoloGame } from './changeSoloGame';

/**
 * Makes the final cut and saves the game: the cards named stay in all four circles, and each other card that was
 * there loses the circle chosen for it (IKI-54-R13). Gives back the rule that refused it, or null.
 */
export function confirmFinalCut(stays: readonly number[], least: Readonly<Record<number, Circle>>): RuleViolation | null {
  return changeSoloGame((game) => game.confirmFinalCut(stays, least));
}
