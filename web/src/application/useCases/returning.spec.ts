// Requirements: IKI-24-R2, IKI-24-R10, IKI-24-R12
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionState } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { RoomView } from '@/domain/match/roomView';
import { snapshot } from '@/domain/match/testSupport';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { listenToRoom, receiveRoomEvent } from './matchSession';
import { saveSlot } from './saveSlot';
import { startMatch } from './startMatch';

let tell: (state: ConnectionState) => void;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-27T10:00:00Z'));
  const gateway = new Proxy({}, {
    get: (_, name) => {
      if (name === 'onEvent') return () => () => undefined;
      if (name === 'onConnection') return (listener: (state: ConnectionState) => void) => { tell = listener; return () => undefined; };
      return async () => { throw new Error('This game is open in another tab.'); };
    },
  }) as MatchGateway;
  providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
});
afterEach(() => vi.useRealTimers());

describe('the server clock', () => {
  it('is measured against this device when a snapshot arrives (IKI-24-R2)', () => {
    // This device's clock is 5 minutes fast: the server says 09:55 when the device says 10:00.
    receiveRoomEvent({ type: 'RoomSnapshot', version: 3, snapshot: { ...snapshot({ version: 3 }), serverTime: '2026-11-27T09:55:00Z' } });

    expect(useRoomStore().clockOffset).toBe(-5 * 60 * 1000);
  });

  it('is taken to be this device’s where a snapshot does not give it, as in demo mode', () => {
    receiveRoomEvent({ type: 'RoomSnapshot', version: 3, snapshot: snapshot({ version: 3 }) });

    expect(useRoomStore().clockOffset).toBe(0);
    expect(useRoomStore().room!.version).toBe(3);
  });
});

describe('a tab whose seat has moved', () => {
  it('goes on saying so after a command could not be sent (IKI-24-R12)', async () => {
    useRoomStore().replace(RoomView.fromSnapshot(snapshot()));
    listenToRoom();
    tell('replaced');

    await startMatch();

    expect(useRoomStore().connection).toBe('replaced');
  });
});

describe('what was typed while the server could not be reached', () => {
  const writing = () => ({
    ...snapshot({ version: 4 }), phase: 'Writing' as const,
    mySlots: [{ slotId: 's1', subjectId: 'p2', circle: 'love' as const, text: '' }, { slotId: 's2', subjectId: 'p2', circle: 'good' as const, text: '' }],
  });

  function gatewayThat(reachable: () => boolean) {
    const sent: unknown[][] = [];
    const gateway = new Proxy({}, {
      get: (_, name) => {
        if (name === 'onEvent' || name === 'onConnection') return () => () => undefined;
        return async (...args: unknown[]) => {
          if (!reachable()) throw new Error('no connection');
          sent.push([name, ...args]);
          return { ok: true };
        };
      },
    }) as MatchGateway;
    providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
    return sent;
  }

  it('is sent when the room is received again, the latest text of each slot once (IKI-24-R10)', async () => {
    let up = false;
    const sent = gatewayThat(() => up);
    receiveRoomEvent({ type: 'RoomSnapshot', version: 4, snapshot: writing() });
    expect(await saveSlot('s1', 'Fixing')).toBe('RateLimited');
    expect(await saveSlot('s1', 'Fixing wifi')).toBe('RateLimited');
    expect(sent).toEqual([]);

    up = true;
    receiveRoomEvent({ type: 'RoomSnapshot', version: 4, snapshot: writing() });
    await vi.runAllTimersAsync();

    expect(sent).toEqual([['saveSlot', 's1', 'Fixing wifi']]);
    expect(useRoomStore().room!.slotsBySubject[0]!.slots[0]!.text).toBe('Fixing wifi');

    receiveRoomEvent({ type: 'RoomSnapshot', version: 5, snapshot: { ...writing(), version: 5 } });
    await vi.runAllTimersAsync();
    expect(sent).toHaveLength(1);
  });

  it('is dropped once the writing round is over', async () => {
    let up = false;
    const sent = gatewayThat(() => up);
    receiveRoomEvent({ type: 'RoomSnapshot', version: 4, snapshot: writing() });
    await saveSlot('s1', 'Too late');

    up = true;
    receiveRoomEvent({ type: 'RoomSnapshot', version: 9, snapshot: { ...writing(), version: 9, phase: 'Building' } });
    await vi.runAllTimersAsync();

    expect(sent).toEqual([]);
  });
});
