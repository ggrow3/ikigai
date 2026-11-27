import type { RuleViolation } from '@/domain/reflection/soloGame';
import { changeSoloGame } from './changeSoloGame';

/** Steps back from the most recent keep, discard or skip (IKI-6-R2). */
export function undoLastCard(): RuleViolation | null {
  return changeSoloGame((game) => game.undo());
}
