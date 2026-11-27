import type { RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/**
 * Keeps the card on the table in the circles chosen and saves the game (IKI-4-R4, IKI-4-R6).
 * Gives back the rule that refused it, or null when the card was kept.
 */
export function keepCard(circles: readonly Circle[]): RuleViolation | null {
  const store = useSoloStore();
  if (!store.game) return 'NoCardOnTable';
  const result = store.game.keepCurrent(circles);
  if (!result.ok) return result.code;
  ports().soloGames.save(result.game);
  store.replace(result.game);
  return null;
}
