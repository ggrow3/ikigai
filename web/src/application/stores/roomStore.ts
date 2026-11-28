import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import type { ConnectionState, ErrorCode } from '@/domain/match/contract';
import type { RoomView } from '@/domain/match/roomView';

/** A command the server refused, or one the client could see would be refused. */
export interface Refusal {
  errorCode: ErrorCode;
  message: string;
}

/**
 * Holds the room the screens show: the latest view built from the server's snapshots and events. It is the only
 * source of match data for components (IKI-26-R5), and only the use cases change it (IKI-34-R22).
 */
export const useRoomStore = defineStore('room', () => {
  const room = shallowRef<RoomView | null>(null);
  /** The last refusal, until a command is accepted. */
  const error = ref<Refusal | null>(null);
  function replace(next: RoomView | null) {
    room.value = next;
  }
  /** Whether the server can be reached (IKI-15-R3). */
  const connection = ref<ConnectionState>('connected');
  function refused(refusal: Refusal | null) {
    error.value = refusal;
  }
  function connected(state: ConnectionState) {
    connection.value = state;
  }
  /** How far the server's clock is ahead of this device's, in milliseconds (IKI-24-R2). */
  const clockOffset = ref(0);
  function clockAhead(ms: number) {
    clockOffset.value = ms;
  }
  /** True while a command the server could not save is being sent again (IKI-27-R11). */
  const savingTrouble = ref(false);
  function troubled(now: boolean) {
    savingTrouble.value = now;
  }
  return { room, error, connection, clockOffset, savingTrouble, replace, refused, connected, clockAhead, troubled };
});
