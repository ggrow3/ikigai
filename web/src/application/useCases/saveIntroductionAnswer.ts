import type { CommandResult, ErrorCode } from '@/domain/match/contract';
import { useRoomStore } from '../stores/roomStore';
import { refuseLocally, sendCommand } from './matchSession';

const notOffered: CommandResult = { ok: false, errorCode: 'WrongPhase', message: '' };

/**
 * Saves the player's answer to one of the room's introduction questions (IKI-57-R5). An empty answer takes it
 * back (IKI-57-R7). An answer the server would refuse is not sent (IKI-34-R18).
 */
export async function saveIntroductionAnswer(questionId: string, text: string): Promise<ErrorCode | null> {
  const problem = useRoomStore().room?.checkIntroductionAnswer(questionId, text);
  if (problem) return refuseLocally(problem);
  return sendCommand(
    (gateway) => gateway.saveIntroduction?.(questionId, text) ?? Promise.resolve(notOffered),
    (view) => view.withIntroductionAnswer(questionId, text));
}
