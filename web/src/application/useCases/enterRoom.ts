import { useRoomStore } from '../stores/roomStore';
import { listenToRoom } from './matchSession';

/**
 * Opens a room's address. A player already in that room keeps their seat (IKI-26-R8); otherwise the server is
 * asked for the room. Gives back whether the player is seated; if not, the join step is shown (IKI-26-R7).
 */
export async function enterRoom(roomCode: string): Promise<boolean> {
  const store = useRoomStore();
  if (store.room?.code === roomCode) return true;
  store.replace(null);
  store.refused(null);
  const result = await listenToRoom().rejoin(roomCode);
  return result.ok && store.room?.code === roomCode;
}
