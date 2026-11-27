import type { RuleViolation } from '@/domain/reflection/soloGame';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/**
 * Discards the card on the table, or skips a prompt, and saves the game (IKI-4-R5, IKI-4-R6).
 * Gives back the rule that refused it, or null when the next card was dealt.
 */
export function discardCard(): RuleViolation | null {
  const store = useSoloStore();
  if (!store.game) return 'NoCardOnTable';
  const result = store.game.discardCurrent();
  if (!result.ok) return result.code;
  ports().soloGames.save(result.game);
  store.replace(result.game);
  return null;
}
