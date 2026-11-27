import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The player locks their board (IKI-20-R7). */
export function submitBoard(): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.submitBoard());
}
