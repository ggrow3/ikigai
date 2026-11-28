import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/** The name of the file a game is exported to (IKI-11-R7). */
export const exportFileName = 'ikigai-cards.json';

/** The solo game as the text of a file, or null when there is no game (IKI-11-R7). */
export function exportSoloGame(): string | null {
  const game = useSoloStore().game ?? ports().soloGames.load();
  return game ? JSON.stringify(game.toSnapshot(), null, 2) : null;
}
