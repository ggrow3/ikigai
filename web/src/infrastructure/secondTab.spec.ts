// Requirements: IKI-24-R5, IKI-24-R12, IKI-16-R2, IKI-33-R5
import { describe, expect, it } from 'vitest';
import type { ConnectionState, RoomEvent } from '@/domain/match/contract';
import { RoomView } from '@/domain/match/roomView';
import { snapshot } from '@/domain/match/testSupport';
import { IdentityClient, identityKey } from './identityClient';
import { reconnectDelay, SignalRMatchGateway, type HubLink } from './signalRMatchGateway';

class FakeLink implements HubLink {
  invoked: unknown[][] = [];
  private handlers = new Map<string, (payload: Record<string, unknown>) => void>();
  private reconnecting = () => {};
  private reconnected = () => {};
  private closed = () => {};
  async start() {}
  async invoke<T>(method: string, ...args: unknown[]) { this.invoked.push([method, ...args]); return { ok: true, roomCode: 'K7QXM' } as T; }
  on(event: string, handler: (payload: Record<string, unknown>) => void) { this.handlers.set(event, handler); }
  onreconnecting(handler: () => void) { this.reconnecting = handler; }
  onreconnected(handler: () => void) { this.reconnected = handler; }
  onclose(handler: () => void) { this.closed = handler; }
  send(event: string, payload: Record<string, unknown>) { this.handlers.get(event)!(payload); }
  drop() { this.reconnecting(); }
  comeBack() { this.reconnected(); }
  close() { this.closed(); }
}

async function seated() {
  const link = new FakeLink();
  const gateway = new SignalRMatchGateway('', { token: async () => 't', forget: () => undefined }, async () => link);
  const states: ConnectionState[] = [];
  const events: RoomEvent[] = [];
  gateway.onConnection((state) => states.push(state));
  gateway.onEvent((event) => events.push(event));
  await gateway.joinRoom('K7QXM', 'Ana');
  return { link, gateway, states, events };
}

describe('a tab whose seat has moved to another tab', () => {
  it('says it has been replaced (IKI-24-R12)', async () => {
    const { link, states, events } = await seated();

    link.send('ConnectionReplaced', { version: 7, roomCode: 'K7QXM' });

    expect(states.at(-1)).toBe('replaced');
    expect(events.at(-1)).toEqual({ type: 'ConnectionReplaced', version: 7, roomCode: 'K7QXM' });
  });

  it('sends no more commands (IKI-24-R12)', async () => {
    const { link, gateway } = await seated();
    link.send('ConnectionReplaced', { version: 7, roomCode: 'K7QXM' });
    const sentBefore = link.invoked.length;

    await expect(gateway.startMatch()).rejects.toThrow();
    await expect(gateway.rejoin('K7QXM')).rejects.toThrow();

    expect(link.invoked).toHaveLength(sentBefore);
  });

  it('does not take the seat back when its connection drops and returns (IKI-24-R12)', async () => {
    const { link, states } = await seated();
    link.send('ConnectionReplaced', { version: 7, roomCode: 'K7QXM' });
    const sentBefore = link.invoked.length;

    link.drop();
    link.comeBack();
    link.close();

    expect(link.invoked).toHaveLength(sentBefore);
    expect(states.at(-1)).toBe('replaced');
    expect(states).not.toContain('disconnected');
  });
});

describe('a connection that has dropped', () => {
  it('is tried again at once, then after longer waits, and then every 10 seconds without end (IKI-24-R5)', () => {
    expect([0, 1, 2, 3, 4, 50, 5000].map(reconnectDelay)).toEqual([0, 2000, 5000, 10000, 10000, 10000, 10000]);
  });
});

describe('the room a replaced tab shows', () => {
  it('stays as it was (IKI-24-R12)', () => {
    const view = RoomView.fromSnapshot(snapshot({ version: 7 }));

    const after = view.apply({ type: 'ConnectionReplaced', version: 7, roomCode: view.code })!;

    expect(after.version).toBe(7);
    expect(after.players).toEqual(view.players);
    expect(after.phase).toBe(view.phase);
  });
});

describe('an identity when the hub cannot be opened', () => {
  const kept = { 'ikigai-identity-v1': JSON.stringify({ playerId: 'p-old', token: 'token-old', expiresAt: '2027-01-01T00:00:00Z' }) };
  function storage() {
    const items = new Map(Object.entries(kept));
    return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
  }
  /** A link whose first start fails, as when the server is away or refuses the token. */
  class FailingLink extends FakeLink {
    starts = 0;
    override async start() { if (this.starts++ === 0) throw new Error('could not start'); }
  }

  it('is kept when the server cannot be reached, so that the seat is still the player’s (IKI-24-R5)', async () => {
    const store = storage();
    const unreachable = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    const gateway = new SignalRMatchGateway('', new IdentityClient('', store, identityKey(null), unreachable), async () => new FailingLink());

    await expect(gateway.rejoin('K7QXM')).rejects.toThrow();

    expect(JSON.parse(store.items.get('ikigai-identity-v1')!).playerId).toBe('p-old');
  });

  it('is kept when the server is in trouble but does not refuse it (IKI-24-R5)', async () => {
    const store = storage();
    const troubled = (async () => new Response(null, { status: 503 })) as typeof fetch;
    const gateway = new SignalRMatchGateway('', new IdentityClient('', store, identityKey(null), troubled), async () => new FailingLink());

    await expect(gateway.rejoin('K7QXM')).rejects.toThrow();

    expect(store.items.has('ikigai-identity-v1')).toBe(true);
  });

  it('is thrown away when the server refuses it, and the connection is tried once more (IKI-33-R5)', async () => {
    const store = storage();
    const refusing = (async () => new Response(null, { status: 401 })) as typeof fetch;
    const link = new FailingLink();
    const gateway = new SignalRMatchGateway('', new IdentityClient('', store, identityKey(null), refusing), async () => link);

    expect((await gateway.rejoin('K7QXM')).ok).toBe(true);

    expect(store.items.has('ikigai-identity-v1')).toBe(false);
    expect(link.starts).toBe(2);
  });
});
