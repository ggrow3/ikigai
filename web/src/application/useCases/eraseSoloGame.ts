import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/** Erases the saved solo game, so that the player can play again from the start (IKI-10-R7). */
export function eraseSoloGame(): void {
  ports().soloGames.remove();
  useSoloStore().replace(null);
}
