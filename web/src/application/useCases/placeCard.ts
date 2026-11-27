import type { ErrorCode } from '@/domain/match/contract';
import type { Circle } from '@/domain/shared/circle';
import { useRoomStore } from '../stores/roomStore';
import { refuseLocally, sendCommand } from './matchSession';

/**
 * Places a card of the player's hand in the circles chosen; no circles means the card is not chosen (IKI-20-R3).
 * A choice the client can see is beyond the limit is not sent (IKI-20-R5, IKI-34-R18).
 */
export async function placeCard(cardId: string, circles: readonly Circle[]): Promise<ErrorCode | null> {
  const room = useRoomStore().room;
  if (!room) return 'WrongPhase';
  const problem = room.checkPlace(cardId, circles);
  if (problem) return refuseLocally(problem);
  return sendCommand((gateway) => gateway.placeCard(cardId, circles), (now) => now.withPlacement(cardId, circles));
}
