import type { ErrorCode } from '@/domain/match/contract';
import { useRoomStore } from '../stores/roomStore';
import { afterRoomReceived, sendCommand } from './matchSession';

/** What was typed while the server could not take it, by room and slot. It is sent when the room is next received. */
const owed = new Map<string, string>();

/**
 * Saves what an author has written in one of their slots (IKI-19-R4). If it cannot be sent now, it is kept and
 * sent when the connection is back, so that nothing the author typed is lost (IKI-24-R10).
 */
export async function saveSlot(slotId: string, text: string): Promise<ErrorCode | null> {
  const room = useRoomStore().room;
  const result = await sendCommand((gateway) => gateway.saveSlot(slotId, text), (view) => view.withSlotText(slotId, text));
  if (room) {
    const key = `${room.code} ${slotId}`;
    if (result === 'RateLimited') owed.set(key, text);
    else owed.delete(key);
  }
  return result;
}

// A fresh snapshot means the connection is back: what is still owed for this room's writing round is sent now.
afterRoomReceived(async () => {
  const room = useRoomStore().room;
  const mine = [...owed].filter(([key]) => room?.phase === 'Writing' && key.startsWith(`${room.code} `));
  owed.clear();
  for (const [key, text] of mine) await saveSlot(key.slice(key.indexOf(' ') + 1), text);
});
