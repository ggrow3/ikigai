// Requirements: IKI-15-R2, IKI-15-R3, IKI-16-R2, IKI-16-R5, IKI-26-R4, IKI-33-R1, IKI-33-R2, IKI-33-R4, IKI-33-R5, IKI-30-R11, IKI-51-R4,
// IKI-51-R5
import { describe, expect, it } from 'vitest';
import { roomEventTypes, type ConnectionState, type RoomEvent } from '@/domain/match/contract';
import { snapshot } from '@/domain/match/testSupport';
import { createPorts } from './compose';
import { DemoMatchServer } from './demo/demoMatchServer';
import { IdentityClient, identityKey } from './identityClient';
import { SignalRMatchGateway, type HubLink } from './signalRMatchGateway';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
}

/** A server that answers the two identity calls, and records what it was asked. */
function identityServer(answers: { create?: object; known?: { status: number; body?: object } } = {}) {
  const calls: { url: string; method: string; authorization: string | null }[] = [];
  const fetcher = (async (url: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({ url: String(url), method, authorization: (init?.headers as Record<string, string> | undefined)?.Authorization ?? null });
    if (method === 'POST') return new Response(JSON.stringify(answers.create ?? { playerId: 'p-new', token: 'token-new', expiresAt: '2027-05-26T10:00:00Z' }), { status: 200 });
    const known = answers.known ?? { status: 200, body: { playerId: 'p-old', token: null, expiresAt: '2027-05-26T10:00:00Z' } };
    return new Response(known.body ? JSON.stringify(known.body) : null, { status: known.status });
  }) as typeof fetch;
  return { calls, fetcher };
}
const stored = (token: string) => ({ 'ikigai-identity-v1': JSON.stringify({ playerId: 'p-old', token, expiresAt: '2027-01-01T00:00:00Z' }) });

describe('the identity client', () => {
  it('asks for an identity when none is stored, keeps it, and asks only once (IKI-33-R1, IKI-33-R2)', async () => {
    const storage = memoryStorage();
    const server = identityServer();
    const client = new IdentityClient('https://api.example', storage, identityKey(null), server.fetcher);
    expect(await Promise.all([client.token(), client.token()])).toEqual(['token-new', 'token-new']);
    expect(await client.token()).toBe('token-new');
    expect(server.calls).toEqual([{ url: 'https://api.example/api/identity', method: 'POST', authorization: null }]);
    expect(JSON.parse(storage.items.get('ikigai-identity-v1')!).playerId).toBe('p-new');
  });

  it('presents a stored token as a bearer token, and creates no new player (IKI-33-R2)', async () => {
    const server = identityServer();
    const client = new IdentityClient('', memoryStorage(stored('token-old')), identityKey(null), server.fetcher);
    expect(await client.token()).toBe('token-old');
    expect(await client.token()).toBe('token-old');
    expect(server.calls).toEqual([{ url: '/api/identity', method: 'GET', authorization: 'Bearer token-old' }]);
  });

  it('keeps the replacement the server gives for a token near its end (IKI-33-R4)', async () => {
    const storage = memoryStorage(stored('token-old'));
    const server = identityServer({ known: { status: 200, body: { playerId: 'p-old', token: 'token-fresh', expiresAt: '2027-11-01T00:00:00Z' } } });
    const client = new IdentityClient('', storage, identityKey(null), server.fetcher);
    expect(await client.token()).toBe('token-fresh');
    expect(JSON.parse(storage.items.get('ikigai-identity-v1')!)).toEqual({ playerId: 'p-old', token: 'token-fresh', expiresAt: '2027-11-01T00:00:00Z' });
  });

  it('asks for a new identity when the server refuses the stored token (IKI-33-R5)', async () => {
    const storage = memoryStorage(stored('token-bad'));
    const server = identityServer({ known: { status: 401 } });
    const client = new IdentityClient('', storage, identityKey(null), server.fetcher);
    expect(await client.token()).toBe('token-new');
    expect(server.calls.map((c) => c.method)).toEqual(['GET', 'POST']);
    expect(JSON.parse(storage.items.get('ikigai-identity-v1')!).token).toBe('token-new');
  });

  it('asks again after the identity is forgotten, and reads unreadable storage as none', async () => {
    const server = identityServer();
    const client = new IdentityClient('', memoryStorage({ 'ikigai-identity-v1': 'not json' }), identityKey(null), server.fetcher);
    await client.token();
    client.forget();
    await client.token();
    expect(server.calls.map((c) => c.method)).toEqual(['POST', 'POST']);
  });

  it('keeps a seat’s identity apart from the browser’s own', () => {
    expect(identityKey(null)).toBe('ikigai-identity-v1');
    expect(identityKey('b')).toBe('ikigai-identity-v1-b');
  });
});

/** A hub connection that records what it is sent and lets the test send events and drop the line. */
class FakeLink implements HubLink {
  invoked: unknown[][] = [];
  starts = 0;
  failStarts = 0;
  answer: unknown = { ok: true };
  private handlers = new Map<string, (payload: Record<string, unknown>) => void>();
  private reconnecting = () => {};
  private reconnected = () => {};
  private closed = () => {};

  async start() {
    this.starts++;
    if (this.failStarts-- > 0) throw new Error('refused');
  }
  async invoke<T>(method: string, ...args: unknown[]) { this.invoked.push([method, ...args]); return this.answer as T; }
  on(event: string, handler: (payload: Record<string, unknown>) => void) { this.handlers.set(event, handler); }
  onreconnecting(handler: () => void) { this.reconnecting = handler; }
  onreconnected(handler: () => void) { this.reconnected = handler; }
  onclose(handler: () => void) { this.closed = handler; }

  send(event: string, payload: Record<string, unknown>) { this.handlers.get(event)!(payload); }
  drop() { this.reconnecting(); }
  comeBack() { this.reconnected(); }
  close() { this.closed(); }
  get heard() { return [...this.handlers.keys()]; }
}

function gatewayWith(link = new FakeLink()) {
  const opened: string[] = [];
  let forgotten = 0;
  const identity = { token: async () => 'token-1', forget: () => void forgotten++ };
  const gateway = new SignalRMatchGateway('https://hub.example', identity, async (url, token) => {
    opened.push(`${url} ${await token()}`);
    return link;
  });
  const events: RoomEvent[] = [];
  const states: ConnectionState[] = [];
  gateway.onEvent((event) => events.push(event));
  gateway.onConnection((state) => states.push(state));
  return { gateway, link, opened, events, states, forgotten: () => forgotten };
}

describe('the SignalR gateway', () => {
  it('opens one connection to the hub, with the player’s token, when it is first needed (IKI-15-R2, IKI-33-R2)', async () => {
    const { gateway, link, opened, states } = gatewayWith();
    expect(opened).toEqual([]);
    await gateway.startMatch();
    await gateway.setReady(true);
    expect(opened).toEqual(['https://hub.example/hubs/match token-1']);
    expect(link.starts).toBe(1);
    expect(states).toEqual(['connected']);
  });

  it('sends each command as its method of the contract, with what it carries (IKI-26-R4)', async () => {
    const { gateway, link } = gatewayWith();
    const settings = { writingMinutes: 4, buildingMinutes: 3, votingSeconds: 45, choicePercent: 50, showAuthors: true };
    await gateway.createRoom('Ana');
    await gateway.joinRoom('K7QXM', 'Ben');
    await gateway.rejoin('K7QXM');
    await gateway.updateSettings(settings);
    await gateway.removePlayer('p3');
    await gateway.startMatch();
    await gateway.saveSlot('s1', 'Dancing');
    await gateway.setReady(true);
    await gateway.placeCard('c1', ['love', 'paid']);
    await gateway.submitBoard();
    await gateway.castVote('p1', 'funniest', 'c1');
    await gateway.nextReveal();
    await gateway.removeCard('c1');
    await gateway.playAgain();
    await gateway.leaveRoom();
    expect(link.invoked).toEqual([
      ['CreateRoom', 'Ana'], ['JoinRoom', 'K7QXM', 'Ben'], ['Rejoin', 'K7QXM'], ['UpdateSettings', settings], ['RemovePlayer', 'p3'], ['StartMatch'],
      ['SaveSlot', 's1', 'Dancing'], ['SetReady', true], ['PlaceCard', 'c1', ['love', 'paid']], ['SubmitBoard'], ['CastVote', 'p1', 'funniest', 'c1'],
      ['NextReveal'], ['RemoveCard', 'c1'], ['PlayAgain'], ['LeaveRoom']]);
  });

  it('gives back the server’s answer as it is', async () => {
    const { gateway, link } = gatewayWith();
    link.answer = { ok: false, errorCode: 'NotHost', message: 'Only the host can do that.' };
    expect(await gateway.startMatch()).toEqual({ ok: false, errorCode: 'NotHost', message: 'Only the host can do that.' });
  });

  it('hears every event of the contract and hands it on with its name (IKI-16-R2)', async () => {
    const { gateway, link, events } = gatewayWith();
    await gateway.startMatch();
    expect(link.heard.sort()).toEqual([...roomEventTypes].sort());
    link.send('PhaseChanged', { version: 4, phase: 'Writing', deadline: '2026-11-27T10:06:00+00:00' });
    link.send('RoomSnapshot', { version: 5, snapshot: snapshot({ version: 5 }) });
    expect(events[0]).toEqual({ type: 'PhaseChanged', version: 4, phase: 'Writing', deadline: '2026-11-27T10:06:00+00:00' });
    expect(events[1]!.type).toBe('RoomSnapshot');
  });

  it('says when the connection drops and comes back, and asks for its room again (IKI-15-R3, IKI-16-R5)', async () => {
    const { gateway, link, states } = gatewayWith();
    link.answer = { ok: true, roomCode: 'K7QXM' };
    await gateway.joinRoom('K7QXM', 'Ben');
    link.drop();
    link.comeBack();
    expect(states).toEqual(['connected', 'reconnecting', 'connected']);
    expect(link.invoked.at(-1)).toEqual(['Rejoin', 'K7QXM']);
  });

  it('asks for no room after a drop when the player has left it', async () => {
    const { gateway, link } = gatewayWith();
    link.answer = { ok: true, roomCode: 'K7QXM' };
    await gateway.createRoom('Ana');
    await gateway.leaveRoom();
    link.comeBack();
    expect(link.invoked.map((call) => call[0])).toEqual(['CreateRoom', 'LeaveRoom']);
  });

  it('fails the command and says so when the server cannot be reached, and tries again next time (IKI-15-R3)', async () => {
    const link = new FakeLink();
    link.failStarts = 2;
    const { gateway, states, opened } = gatewayWith(link);
    await expect(gateway.startMatch()).rejects.toThrow();
    expect(states).toEqual(['disconnected']);
    expect((await gateway.startMatch()).ok).toBe(true);
    expect(states).toEqual(['disconnected', 'connected']);
    expect(opened).toHaveLength(2);
  });

  it('throws a refused identity away and tries once with a new one (IKI-33-R5)', async () => {
    const link = new FakeLink();
    link.failStarts = 1;
    const { gateway, forgotten, states } = gatewayWith(link);
    expect((await gateway.startMatch()).ok).toBe(true);
    expect(forgotten()).toBe(1);
    expect(link.starts).toBe(2);
    expect(states).toEqual(['connected']);
  });

  it('opens a new connection after the old one has closed for good', async () => {
    const { gateway, link, states, opened } = gatewayWith();
    await gateway.startMatch();
    link.close();
    expect(states).toEqual(['connected', 'disconnected']);
    await gateway.startMatch();
    expect(opened).toHaveLength(2);
  });
});

describe('what stands behind the ports', () => {
  it('is the stand-in with its demo controls in demo mode (IKI-51-R4, IKI-30-R11)', () => {
    const ports = createPorts(memoryStorage());
    expect(ports.match).toBeInstanceOf(DemoMatchServer);
    expect(ports.demo).toBe(ports.match);
  });

  it('is the real hub, with no demo controls, when demo mode is off (IKI-51-R5)', () => {
    const ports = createPorts(memoryStorage(), { demo: false, apiBaseUrl: 'http://localhost:5080', hubBaseUrl: 'http://localhost:5080' });
    expect(ports.match).toBeInstanceOf(SignalRMatchGateway);
    expect(ports.demo).toBeUndefined();
  });
});
