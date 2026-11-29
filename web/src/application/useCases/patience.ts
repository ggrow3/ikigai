// The use cases of Patience (IKI-58). Each asks the game for one change, and the game is saved when it accepts.
import { isBetterPatience } from '@/domain/reflection/patienceBest';
import { SoloGame, type RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { changeSoloGame } from './changeSoloGame';

/** Starts a new game of Patience. It replaces any saved game (IKI-58-R2). */
export function startPatienceGame(): void {
  const game = SoloGame.startPatience(ports().random);
  ports().soloGames.save(game);
  useSoloStore().replace(game);
}

/** Takes the free card of a column and puts it on the table (IKI-58-R4). */
export function takePatienceCard(place: number): RuleViolation | null {
  return changeSoloGame((game) => game.takeCard(place));
}

/** Puts the card on the table back in its column. No turn is counted (IKI-58-R5). */
export function putPatienceCardBack(): RuleViolation | null {
  return changeSoloGame((game) => game.putBack());
}

/**
 * Keeps the card on the table in the circles chosen (IKI-58-R12). When that puts the player out in fewer turns
 * than the best so far, the number of turns is kept as the best (IKI-58-R17).
 */
export function keepPatienceCard(circles: readonly Circle[]): RuleViolation | null {
  const refused = changeSoloGame((game) => game.keepCurrent(circles));
  const store = useSoloStore();
  const view = store.game?.patience;
  if (refused === null && view?.outcome === 'won') {
    const kept = ports().patienceBest;
    const best = kept ? kept.load() : store.patienceBest;
    if (isBetterPatience(view.turns, best)) {
      kept?.save(view.turns);
      store.bestPatience(view.turns);
    } else store.bestPatience(best);
  }
  return refused;
}

/** Ends the game as lost (IKI-58-R15). */
export function giveUpPatience(): RuleViolation | null {
  return changeSoloGame((game) => game.giveUp());
}

/** Reads the best result kept in the browser, for the start screen (IKI-58-R18). */
export function loadPatienceBest(): void {
  const kept = ports().patienceBest;
  if (kept) useSoloStore().bestPatience(kept.load());
}
