import type { GameMode } from '@/domain/reflection/deckBuilder';
import { SoloGame } from '@/domain/reflection/soloGame';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

/** Starts a new solo game. It replaces any saved game (IKI-2-R4). */
export function startSoloGame(mode: GameMode): void {
  const game = SoloGame.start(mode, ports().random);
  ports().soloGames.save(game);
  useSoloStore().replace(game);
}
