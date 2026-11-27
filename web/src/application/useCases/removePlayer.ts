import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host removes a player from the lobby (IKI-18-R6). */
export function removePlayer(playerId: string): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.removePlayer(playerId));
}
