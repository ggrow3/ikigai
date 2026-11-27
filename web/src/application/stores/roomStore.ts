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
  return { room, error, connection, replace, refused, connected };
});
