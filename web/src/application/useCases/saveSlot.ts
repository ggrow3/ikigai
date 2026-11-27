import type { ErrorCode } from '@/domain/match/contract';
import { sendCommand } from './matchSession';

/** Saves what an author has written in one of their slots (IKI-19-R4). */
export function saveSlot(slotId: string, text: string): Promise<ErrorCode | null> {
  return sendCommand((gateway) => gateway.saveSlot(slotId, text), (room) => room.withSlotText(slotId, text));
}
