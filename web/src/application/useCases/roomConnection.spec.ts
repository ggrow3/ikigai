// Requirements: IKI-15-R3
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ConnectionState } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { RoomView } from '@/domain/match/roomView';
import { snapshot } from '@/domain/match/testSupport';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { createRoom } from './createRoom';
import { enterRoom } from './enterRoom';
import { joinRoom } from './joinRoom';
import { startMatch } from './startMatch';

let tell: (state: ConnectionState) => void;
let reachable: boolean;

beforeEach(() => {
  setActivePinia(createPinia());
  reachable = false;
  const answer = async () => {
    if (!reachable) throw new Error('no connection');
    return { ok: true as const, roomCode: 'K7QXM' };
  };
  const gateway = new Proxy({}, {
    get: (_, name) => {
      if (name === 'onEvent') return (listener: (event: unknown) => void) => { listener({ type: 'RoomSnapshot', version: 1, snapshot: snapshot() }); return () => undefined; };
      if (name === 'onConnection') return (listener: (state: ConnectionState) => void) => { tell = listener; return () => undefined; };
      return answer;
    },
  }) as MatchGateway;
  providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
});

describe('when the server cannot be reached', () => {
  it('creating, joining and opening a room seat nobody, show no refusal and say the connection is gone (IKI-15-R3)', async () => {
    expect(await createRoom('Ana')).toBeNull();
    expect(await joinRoom('K7QXM', 'Ben')).toBeNull();
    useRoomStore().replace(null);
    expect(await enterRoom('K7QXM')).toBe(false);
    expect(useRoomStore().error).toBeNull();
    expect(useRoomStore().connection).toBe('disconnected');
  });

  it('a command of a match is not applied and is not shown as a refusal', async () => {
    useRoomStore().replace(RoomView.fromSnapshot(snapshot()));
    expect(await startMatch()).not.toBeNull();
    expect(useRoomStore().room!.phase).toBe('Lobby');
    expect(useRoomStore().error).toBeNull();
    expect(useRoomStore().connection).toBe('disconnected');
  });

  it('the store follows the connection as it drops and comes back', async () => {
    reachable = true;
    await createRoom('Ana');
    tell('reconnecting');
    expect(useRoomStore().connection).toBe('reconnecting');
    tell('connected');
    expect(useRoomStore().connection).toBe('connected');
  });
});
