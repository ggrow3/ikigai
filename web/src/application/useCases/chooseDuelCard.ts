import type { DuelPick, RuleViolation } from '@/domain/reflection/soloGame';
import { changeSoloGame } from './changeSoloGame';

/**
 * Chooses one card of the duel on the table and saves the game. The other card is discarded, and the chosen card
 * is on the table to be sorted (IKI-54-R4). Gives back the rule that refused it, or null.
 */
export function chooseDuelCard(pick: DuelPick): RuleViolation | null {
  return changeSoloGame((game) => game.chooseDuel(pick));
}
