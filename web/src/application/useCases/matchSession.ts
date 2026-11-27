// What the match use cases share: hearing the server's events, and sending a command and dealing with its answer.
import type { CommandResult, ErrorCode, RoomEvent } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { RoomView } from '@/domain/match/roomView';
import { matchGateway } from '../ports';
import { useRoomStore } from '../stores/roomStore';

let heard: MatchGateway | null = null;
let stop: (() => void) | null = null;

/** Starts hearing the server's events, once for each gateway (IKI-26-R4). */
export function listenToRoom(): MatchGateway {
  const gateway = matchGateway();
  if (heard !== gateway) {
    stop?.();
    heard = gateway;
    stop = gateway.onEvent(receiveRoomEvent);
  }
  return gateway;
}

/**
 * Applies an event to the room in the store (IKI-26-R5). When a version was missed, a fresh snapshot is asked for
 * (IKI-16-R7). Outside a room only a snapshot means anything.
 */
export function receiveRoomEvent(event: RoomEvent): void {
  const store = useRoomStore();
  if (event.type === 'RoomSnapshot') return store.replace(RoomView.fromSnapshot(event.snapshot));
  if (!store.room) return;
  const next = store.room.apply(event);
  if (next) store.replace(next);
  else void matchGateway().rejoin(store.room.code);
}

/** Keeps a refusal the client could see coming, without sending anything (IKI-34-R18). */
export function refuseLocally(errorCode: ErrorCode): ErrorCode {
  useRoomStore().refused({ errorCode, message: '' });
  return errorCode;
}

/**
 * Sends a command for the room the player is in. Gives back the error code of a refusal, which is kept for the
 * screen to explain, or null when the server accepted it. `whenAccepted` changes the view for what the player did
 * themselves, since the server sends no event back for that.
 */
export async function sendCommand(
  send: (gateway: MatchGateway, room: RoomView) => Promise<CommandResult>,
  whenAccepted?: (room: RoomView) => RoomView,
): Promise<ErrorCode | null> {
  const store = useRoomStore();
  if (!store.room) return 'WrongPhase';
  const result = await send(listenToRoom(), store.room);
  if (!result.ok) {
    store.refused({ errorCode: result.errorCode, message: result.message });
    return result.errorCode;
  }
  store.refused(null);
  if (whenAccepted && store.room) store.replace(whenAccepted(store.room));
  return null;
}
