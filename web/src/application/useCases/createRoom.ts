import { checkDisplayName } from '@/domain/match/joining';
import { useRoomStore } from '../stores/roomStore';
import { reach, refuseLocally } from './matchSession';

/** Creates a room with the player as its host (IKI-17-R1). Gives back the room code, or null when it was refused. */
export async function createRoom(displayName: string): Promise<string | null> {
  const invalid = checkDisplayName(displayName);
  if (invalid) {
    refuseLocally(invalid);
    return null;
  }
  const result = await reach((gateway) => gateway.createRoom(displayName.trim()));
  if (!result) return null;
  useRoomStore().refused(result.ok ? null : { errorCode: result.errorCode, message: result.message });
  return result.ok ? result.roomCode : null;
}
