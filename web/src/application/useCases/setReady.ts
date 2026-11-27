import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** An author says whether they have finished writing (IKI-19-R7). */
export function setReady(ready: boolean): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.setReady(ready));
}
