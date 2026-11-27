import type { RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { changeSoloGame } from './changeSoloGame';

/** Keeps the player's answer to the prompt card on the table as a card, and deals the next card (IKI-5-R3). */
export function answerPrompt(text: string, circles: readonly Circle[]): RuleViolation | null {
  return changeSoloGame((game) => game.answerPrompt(text, circles));
}
