import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** The host removes a card from the board for everyone (IKI-25-R8). */
export function removeCard(cardId: string): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.removeCard(cardId));
}
