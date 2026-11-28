import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host of a large group pauses the reveal, or lets it carry on by itself (IKI-40-R16). */
export function pauseReveal(paused: boolean): Promise<ErrorCode | null> {
  return sendCommand(async (gateway) => (await gateway.setRevealPaused?.(paused)) ?? { ok: false, errorCode: 'WrongPhase', message: '' });
}
