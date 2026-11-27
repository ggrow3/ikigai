import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host returns everyone to the lobby for a new match (IKI-14-R9). */
export function playAgain(): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.playAgain());
}
