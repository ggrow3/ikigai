import type { ErrorCode, VoteCategory } from '@/domain/match/contract';
import { useRoomStore } from '../stores/roomStore';
import { refuseLocally, sendCommand } from './matchSession';

/** Votes for a card on the board being shown, as the funniest or the most accurate (IKI-21-R4). */
export async function castVote(category: VoteCategory, cardId: string): Promise<ErrorCode | null> {
  const room = useRoomStore().room;
  if (!room) return 'WrongPhase';
  const problem = room.checkVote(cardId);
  if (problem) return refuseLocally(problem);
  return sendCommand((gateway, now) => gateway.castVote(now.voting?.subjectId ?? '', category, cardId), (now) => now.withVote(category, cardId));
}
