import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host starts the match (IKI-18-R5). */
export function startMatch(): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.startMatch());
}
