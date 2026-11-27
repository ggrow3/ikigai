import { checkDisplayName, normaliseRoomCode } from '@/domain/match/joining';
import { useRoomStore } from '../stores/roomStore';
import { reach, refuseLocally } from './matchSession';

/**
 * Joins a room with a display name (IKI-17-R3). The code may be typed in lower case and with spaces (IKI-17-R8).
 * Gives back the room code, or null when the join was refused.
 */
export async function joinRoom(typedCode: string, displayName: string): Promise<string | null> {
  const roomCode = normaliseRoomCode(typedCode);
  const invalid = roomCode ? checkDisplayName(displayName) : 'RoomNotFound';
  if (!roomCode || invalid) {
    refuseLocally(invalid ?? 'RoomNotFound');
    return null;
  }
  const result = await reach((gateway) => gateway.joinRoom(roomCode, displayName.trim()));
  if (!result) return null;
  useRoomStore().refused(result.ok ? null : { errorCode: result.errorCode, message: result.message });
  return result.ok ? result.roomCode : null;
}
