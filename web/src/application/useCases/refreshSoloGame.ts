import type { SoloGameSync } from '@/domain/reflection/soloGameRepository';
import { ports } from '../ports';
import { useSoloStore } from '../stores/soloStore';

let watched: SoloGameSync | null = null;

/**
 * Brings the game saved on the server and the one in the browser together when the solo game opens (IKI-11-R3,
 * IKI-11-R5), and keeps the store told whether the latest game has been saved (IKI-11-R4). Where nothing is sent
 * to a server, as in demo mode, it does nothing.
 */
export async function refreshSoloGame(): Promise<void> {
  const sync = ports().soloSync;
  if (!sync) return;
  if (watched !== sync) {
    watched = sync;
    sync.onState((state) => useSoloStore().saving(state));
  }
  const game = await sync.refresh();
  if (game) useSoloStore().replace(game);
}
