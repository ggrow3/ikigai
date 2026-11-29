// The moves of a voyage (IKI-62). Each asks the game for one change. When the game takes it, the new game is saved
// and shown, so that a reload returns to the same card (IKI-62-R29). Each gives back the rule that refused, or null.
import { SoloGame, type RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { changeSoloGame } from './changeSoloGame';

/** Starts a new voyage at the dock. It replaces any saved game (IKI-62-R2). */
export function setSail(): void {
  const game = SoloGame.startVoyage(ports().random);
  ports().soloGames.save(game);
  useSoloStore().replace(game);
}

/** Takes a card of the dock aboard (IKI-62-R4). */
export function takeAboard(text: string): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.takeAboard(text)));
}

/** Puts a card that is aboard back ashore (IKI-62-R4). */
export function putAshore(text: string): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.putAshore(text)));
}

/** Takes a card the player wrote aboard (IKI-62-R5). */
export function writeCardAboard(text: string): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.writeCard(text)));
}

/** Leaves the dock for the first island (IKI-62-R9). */
export function castOff(): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.castOff(ports().random)));
}

/** Says whether the card at the island goes into its circle (IKI-62-R12, IKI-62-R13). */
export function decideCard(goesIn: boolean): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.decide(goesIn)));
}

/** Takes back the most recent decision made at the island (IKI-62-R15). */
export function undoDecision(): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.undo()));
}

/** Leaves a finished island: for the next one, for the card that comes back, or for the arrival (IKI-62-R17, IKI-62-R18, IKI-62-R21). */
export function sailOn(): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.sailOn(ports().random)));
}

/** Takes the card that came back aboard, in the circles chosen for the islands already visited (IKI-62-R19). */
export function takeBackAboard(circles: readonly Circle[]): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.takeBack(circles)));
}

/** Lets the card that came back go (IKI-62-R20). */
export function letGo(): RuleViolation | null {
  return changeSoloGame((game) => game.sail((voyage) => voyage.letGo()));
}
