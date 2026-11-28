// Requirements: IKI-50-R8
import { describe, expect, it } from 'vitest';
import type { RoomEvent } from '@/domain/match/contract';
import { standardRules } from '@/domain/match/standardRules';
import { seeded } from '@/domain/reflection/testSupport';
import { DemoMatchServer } from './demoMatchServer';

describe('demo mode', () => {
  it('sends the standard rule values in its snapshot, as a server does (IKI-50-R8)', async () => {
    const server = new DemoMatchServer({ random: seeded(11), now: () => new Date(Date.UTC(2026, 10, 27, 10, 0, 0)), scheduler: { after: () => () => {} } });
    const events: RoomEvent[] = [];
    server.onEvent((event) => events.push(event));
    expect((await server.createRoom('Ana')).ok).toBe(true);
    const snapshots = events.filter((event) => event.type === 'RoomSnapshot');
    expect(snapshots.length).toBeGreaterThan(0);
    expect(snapshots.at(-1)!.snapshot.rules).toEqual(standardRules);
  });
});
