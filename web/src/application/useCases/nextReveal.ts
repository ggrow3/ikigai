import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host reveals the next board, or the scores after the last (IKI-23-R3). */
export function nextReveal(): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.nextReveal());
}
