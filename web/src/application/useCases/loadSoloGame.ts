import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/** Brings back the saved solo game, if there is one, so that it can be continued (IKI-2-R3, IKI-2-R5). */
export function loadSoloGame(): void {
  useSoloStore().replace(ports().soloGames.load());
}
