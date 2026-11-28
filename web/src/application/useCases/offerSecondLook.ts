import type { RuleViolation } from '@/domain/reflection/soloGame';
import { ports } from '../ports';
import { changeSoloGame } from './changeSoloGame';

/**
 * Puts one discarded card back on the table when the deck is finished and a second look is due, and saves the
 * game (IKI-54-R7). Gives back the rule that refused it, or null.
 */
export function offerSecondLook(): RuleViolation | null {
  return changeSoloGame((game) => game.dealSecondLook(ports().random));
}
