import type { ErrorCode, VoteCategory } from '@/domain/match/contract';
import { useRoomStore } from '../stores/roomStore';
import { refuseLocally, sendCommand } from './matchSession';

/**
 * Votes for a card as the funniest or the most accurate (IKI-21-R4): on the board being shown, on the player's own
 * board in Duo, or on any board of a large group's gallery. In the gallery the server sends the player's votes
 * back, since a fourth vote moves the earliest, so nothing is changed here (IKI-40-R13).
 */
export async function castVote(category: VoteCategory, cardId: string): Promise<ErrorCode | null> {
  const room = useRoomStore().room;
  if (!room) return 'WrongPhase';
  const problem = room.checkVote(cardId);
  if (problem) return refuseLocally(problem);
  const subjectId = room.boardHolding(cardId)?.subjectId ?? '';
  return sendCommand((gateway) => gateway.castVote(subjectId, category, cardId), room.gallery ? undefined : (now) => now.withVote(category, cardId));
}
