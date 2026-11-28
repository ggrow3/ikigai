// What the match use cases share: hearing the server's events, and sending a command and dealing with its answer.
import type { CommandResult, ErrorCode, RoomEvent } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { RoomView } from '@/domain/match/roomView';
import { matchGateway } from '../ports';
import { useRoomStore } from '../stores/roomStore';

let heard: MatchGateway | null = null;
let stop: (() => void)[] = [];

/** Starts hearing the server's events and the state of the connection, once for each gateway (IKI-26-R4). */
export function listenToRoom(): MatchGateway {
  const gateway = matchGateway();
  if (heard !== gateway) {
    stop.forEach((end) => end());
    heard = gateway;
    stop = [gateway.onEvent(receiveRoomEvent), gateway.onConnection?.((state) => useRoomStore().connected(state)) ?? (() => undefined)];
  }
  return gateway;
}

/**
 * Asks the server for something. If the server cannot be reached at all, that is not a refusal of the command:
 * the store is told the connection is gone, and null comes back (IKI-15-R3).
 */
export async function reach<T>(ask: (gateway: MatchGateway) => Promise<T>): Promise<T | null> {
  const gateway = listenToRoom();
  try {
    return await ask(gateway);
  } catch {
    // A connection that is already being tried again, or whose seat has moved, goes on saying so.
    const store = useRoomStore();
    if (store.connection === 'connected') store.connected('disconnected');
    return null;
  }
}

const whenReceived: (() => Promise<void>)[] = [];

/** Asks to be run each time the room is received whole, which is what happens when a connection comes back (IKI-16-R5). */
export function afterRoomReceived(run: () => Promise<void>): void {
  whenReceived.push(run);
}

/**
 * Applies an event to the room in the store (IKI-26-R5). When a version was missed, a fresh snapshot is asked for
 * (IKI-16-R7). Outside a room only a snapshot means anything.
 */
export function receiveRoomEvent(event: RoomEvent): void {
  const store = useRoomStore();
  if (event.type === 'RoomSnapshot') {
    // The server's clock is measured against this device's whenever a snapshot arrives (IKI-24-R2).
    const serverTime = event.snapshot.serverTime ? Date.parse(event.snapshot.serverTime) : NaN;
    if (!Number.isNaN(serverTime)) store.clockAhead(serverTime - Date.now());
    store.replace(RoomView.fromSnapshot(event.snapshot));
    for (const run of whenReceived) void run();
    return;
  }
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

/** How long to wait before each new try of a command the server could not save, in milliseconds (IKI-27-R11). */
const tryAgainAfter = [1000, 2000, 4000];

/**
 * Sends a command for the room the player is in. Gives back the error code of a refusal, which is kept for the
 * screen to explain, or null when the server accepted it. `whenAccepted` changes the view for what the player did
 * themselves, since the server sends no event back for that. When the server answers that it could not save and
 * the command may be tried again, it is sent again after a wait, up to three more times, and the room says it is
 * having trouble saving (IKI-27-R11): such an answer means the command changed nothing.
 */
export async function sendCommand(
  send: (gateway: MatchGateway, room: RoomView) => Promise<CommandResult>,
  whenAccepted?: (room: RoomView) => RoomView,
): Promise<ErrorCode | null> {
  const store = useRoomStore();
  if (!store.room) return 'WrongPhase';
  const room = store.room;
  let result = await reach((gateway) => send(gateway, room));
  for (const wait of tryAgainAfter) {
    if (!result || result.ok || result.errorCode !== 'TryAgain') break;
    store.troubled(true);
    await new Promise((done) => setTimeout(done, wait));
    result = await reach((gateway) => send(gateway, room));
  }
  store.troubled(false);
  if (!result) return 'RateLimited';
  if (!result.ok) {
    store.refused({ errorCode: result.errorCode, message: result.message });
    return result.errorCode;
  }
  store.refused(null);
  if (whenAccepted && store.room) store.replace(whenAccepted(store.room));
  return null;
}
