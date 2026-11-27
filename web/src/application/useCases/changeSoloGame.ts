import type { RuleViolation, SoloGame, SoloResult } from '@/domain/reflection/soloGame';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/**
 * Asks the game on the table for a change. When the game accepts it, the new game is saved and shown (IKI-4-R6).
 * Gives back the rule that refused it, or null when the change was made.
 */
export function changeSoloGame(change: (game: SoloGame) => SoloResult): RuleViolation | null {
  const store = useSoloStore();
  if (!store.game) return 'NoCardOnTable';
  const result = change(store.game);
  if (!result.ok) return result.code;
  ports().soloGames.save(result.game);
  store.replace(result.game);
  return null;
}
