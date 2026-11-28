import { cleanSavedGame, maxSavedGameSize } from '@/domain/reflection/savedGame';
import { SoloGame } from '@/domain/reflection/soloGame';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/**
 * Replaces the solo game with the one in a file and saves it (IKI-11-R8). The file must be under 2 MB and pass
 * the checks of a saved game (IKI-11-R6). False when it does not: the current game is kept (IKI-2-R6).
 */
export function importSoloGame(fileText: string): boolean {
  if (fileText.length >= maxSavedGameSize) return false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fileText);
  } catch {
    return false;
  }
  const cleaned = cleanSavedGame(parsed);
  const game = cleaned && SoloGame.restore(cleaned);
  if (!game) return false;
  ports().soloGames.save(game);
  useSoloStore().replace(game);
  return true;
}
