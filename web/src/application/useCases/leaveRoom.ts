import type { ErrorCode } from '@/domain/match/contract';
import { useRoomStore } from '../stores/roomStore';
import { sendCommand } from './matchSession';

/** Gives up the player's seat and forgets the room. */
export async function leaveRoom(): Promise<ErrorCode | null> {
  const refused = await sendCommand((gateway) => gateway.leaveRoom());
  if (refused === null) useRoomStore().replace(null);
  return refused;
}
