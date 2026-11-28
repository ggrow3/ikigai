// Requirements: IKI-11-R1, IKI-11-R2, IKI-11-R3, IKI-11-R4, IKI-11-R5, IKI-11-R9, IKI-33-R2, IKI-33-R5, IKI-30-R11
import { describe, expect, it } from 'vitest';
import type { IdentityProvider } from '@/domain/identity/identityProvider';
import { SoloGame, type SoloSnapshot } from '@/domain/reflection/soloGame';
import type { SaveState, SoloGameBackup } from '@/domain/reflection/soloGameRepository';
import { createPorts } from './compose';
import { LocalSoloGameRepository, storageKey } from './localSoloGameRepository';
import { SoloGameApi } from './soloGameApi';
import { retryDelays, saveDelay, SyncedSoloGameRepository, unsavedKey, type Timer } from './syncedSoloGameRepository';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
}

/** Time that only moves when a test moves it. */
class HandTimer implements Timer {
  now = 0;
  private waiting: { at: number; run: () => void }[] = [];
  after(ms: number, run: () => void) {
    const entry = { at: this.now + ms, run };
    this.waiting.push(entry);
    return () => void (this.waiting = this.waiting.filter((other) => other !== entry));
  }
  /** Moves time on, runs what has fallen due, and lets what it started finish. */
  async pass(ms: number) {
    this.now += ms;
    const due = this.waiting.filter((entry) => entry.at <= this.now);
    this.waiting = this.waiting.filter((entry) => entry.at > this.now);
    for (const entry of due) entry.run();
    for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  }
  get pending() { return this.waiting.length; }
  get next() { return Math.min(...this.waiting.map((entry) => entry.at)) - this.now; }
}

/** The server's copy, in memory. It can be made unreachable. */
class FakeBackup implements SoloGameBackup {
  game: SoloSnapshot | null = null;
  reachable = true;
  stores: SoloSnapshot[] = [];
  erases = 0;
  reads = 0;
  async read() { this.reads++; this.check(); return this.game; }
  async store(game: SoloSnapshot) { this.check(); this.stores.push(game); this.game = game; }
  async erase() { this.check(); this.erases++; this.game = null; }
  private check() { if (!this.reachable) throw new Error('unreachable'); }
}

const deck = [{ kind: 'deck' as const, text: 'Growing veg' }, { kind: 'deck' as const, text: 'Fixing things' }, { kind: 'deck' as const, text: 'Telling stories' },
  { kind: 'deck' as const, text: 'Listening' }, { kind: 'deck' as const, text: 'Cooking' }, { kind: 'deck' as const, text: 'Teaching' }];
const fresh = () => SoloGame.withDeck('quick', deck);
function keep(game: SoloGame): SoloGame {
  const result = game.keepCurrent(['love']);
  if (!result.ok) throw new Error(result.code);
  return result.game;
}

function make(initial: Record<string, string> = {}) {
  const storage = memoryStorage(initial);
  const backup = new FakeBackup();
  const timer = new HandTimer();
  const repository = new SyncedSoloGameRepository(new LocalSoloGameRepository(storage), backup, storage, timer);
  const states: SaveState[] = [];
  repository.onState((state) => states.push(state));
  return { storage, backup, timer, repository, states };
}

describe('saving the solo game to the server', () => {
  it('writes the browser copy at once and sends five quick changes as one request within 2 seconds (IKI-11-R1)', async () => {
    const { storage, backup, timer, repository, states } = make();
    let game = fresh();
    for (let card = 0; card < 5; card++) {
      game = keep(game);
      repository.save(game);
      await timer.pass(150);
    }
    expect(JSON.parse(storage.items.get(storageKey)!).cards).toHaveLength(5);
    expect(backup.stores).toHaveLength(0);

    await timer.pass(saveDelay);

    expect(timer.now).toBeLessThanOrEqual(2000);
    expect(backup.stores).toHaveLength(1);
    expect(backup.stores[0]!.cards).toHaveLength(5);
    expect(states).toEqual(['saved', 'saving', 'saved']);
    expect(storage.items.has(unsavedKey)).toBe(false);
    expect(timer.pending).toBe(0);
  });

  it('sends again when a change comes while a request is on its way (IKI-11-R1)', async () => {
    const { backup, timer, repository } = make();
    const first = keep(fresh());
    repository.save(first);
    const original = backup.store.bind(backup);
    backup.store = async (game) => {
      repository.save(keep(first)); // the player keeps another card while the first save is in the air
      backup.store = original;
      await original(game);
    };

    await timer.pass(saveDelay);
    expect(backup.stores).toHaveLength(1);
    await timer.pass(saveDelay);

    expect(backup.stores).toHaveLength(2);
    expect(backup.game!.cards).toHaveLength(2);
  });

  it('keeps the browser copy, says unsaved and tries again with growing waits until it gets through (IKI-11-R4)', async () => {
    const { storage, backup, timer, repository, states } = make();
    backup.reachable = false;
    repository.save(keep(fresh()));

    await timer.pass(saveDelay);
    expect(states.at(-1)).toBe('unsaved');
    expect(repository.load()!.cards).toHaveLength(1);
    expect(storage.items.get(unsavedKey)).toBe('changed');

    const waits: number[] = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      waits.push(timer.next);
      await timer.pass(timer.next);
    }
    expect(waits).toEqual([...retryDelays, retryDelays.at(-1)]);
    expect(backup.stores).toHaveLength(0);

    backup.reachable = true;
    await timer.pass(timer.next);
    expect(backup.game!.cards).toHaveLength(1);
    expect(states.at(-1)).toBe('saved');
    expect(storage.items.has(unsavedKey)).toBe(false);
    expect(timer.pending).toBe(0);
  });

  it('erases the game on the server when it is erased here (IKI-11-R9)', async () => {
    const { storage, backup, timer, repository } = make();
    repository.save(keep(fresh()));
    await timer.pass(saveDelay);

    repository.remove();
    expect(repository.load()).toBeNull();
    expect(storage.items.get(unsavedKey)).toBe('erased');
    await timer.pass(saveDelay);

    expect(backup.erases).toBe(1);
    expect(backup.game).toBeNull();
    expect(storage.items.has(unsavedKey)).toBe(false);
  });
});

describe('when the application loads', () => {
  const saved = (game: SoloGame) => ({ [storageKey]: JSON.stringify(game.toSnapshot()) });

  it('takes the game the server has when the browser has none (IKI-11-R3)', async () => {
    const { storage, backup, repository } = make();
    backup.game = keep(keep(fresh())).toSnapshot();

    const game = await repository.refresh();

    expect(game!.cards).toHaveLength(2);
    expect(JSON.parse(storage.items.get(storageKey)!).cards).toHaveLength(2);
    expect(backup.stores).toHaveLength(0);
  });

  it('changes nothing when the browser and the server have the same game (IKI-11-R3)', async () => {
    const game = keep(fresh());
    const { backup, timer, repository } = make(saved(game));
    backup.game = game.toSnapshot();

    expect(await repository.refresh()).toBeUndefined();
    expect(timer.pending).toBe(0);
  });

  it('keeps the browser copy and sends it when it has changes the server has not had (IKI-11-R5)', async () => {
    const here = keep(keep(fresh()));
    const { backup, timer, repository, states } = make({ ...saved(here), [unsavedKey]: 'changed' });
    backup.game = keep(fresh()).toSnapshot();

    expect(await repository.refresh()).toBeUndefined();
    expect(backup.reads).toBe(0);
    await timer.pass(0);

    expect(backup.game.cards).toHaveLength(2);
    expect(repository.load()!.cards).toHaveLength(2);
    expect(states.at(-1)).toBe('saved');
  });

  it('finishes an erase that had not reached the server (IKI-11-R5, IKI-11-R9)', async () => {
    const { backup, timer, repository } = make({ [unsavedKey]: 'erased' });
    backup.game = keep(fresh()).toSnapshot();

    expect(await repository.refresh()).toBeUndefined();
    await timer.pass(0);

    expect(backup.game).toBeNull();
    expect(repository.load()).toBeNull();
  });

  it('sends a game the server has never had, such as one from before saving existed (IKI-11-R3)', async () => {
    const { backup, timer, repository } = make(saved(keep(fresh())));

    expect(await repository.refresh()).toBeUndefined();
    await timer.pass(saveDelay);

    expect(backup.game!.cards).toHaveLength(1);
  });

  it('leaves the browser copy alone when the server cannot be reached (IKI-11-R4)', async () => {
    const { backup, repository } = make(saved(keep(fresh())));
    backup.reachable = false;

    expect(await repository.refresh()).toBeUndefined();
    expect(repository.load()!.cards).toHaveLength(1);
  });

  it('leaves the browser copy alone when the player changes it while the server is being asked (IKI-11-R5)', async () => {
    const { backup, timer, repository } = make();
    backup.game = keep(keep(fresh())).toSnapshot();
    const read = backup.read.bind(backup);
    backup.read = async () => {
      repository.save(keep(fresh()));
      return read();
    };

    expect(await repository.refresh()).toBeUndefined();
    await timer.pass(saveDelay);

    expect(repository.load()!.cards).toHaveLength(1);
    expect(backup.game.cards).toHaveLength(1);
  });

  it('does not take from the server what is not a saved game (IKI-11-R6)', async () => {
    const { backup, repository } = make();
    backup.game = { v: 9 } as unknown as SoloSnapshot;

    expect(await repository.refresh()).toBeUndefined();
    expect(repository.load()).toBeNull();
  });
});

describe('the save API client', () => {
  function server(answers: (() => Response)[]) {
    const calls: { url: string; method: string; authorization: string; body: string | null }[] = [];
    const fetcher = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      calls.push({ url: String(url), method: init?.method ?? 'GET', authorization: headers.Authorization!, body: (init?.body as string | undefined) ?? null });
      return answers.shift()!();
    }) as typeof fetch;
    return { calls, fetcher };
  }
  function identity(): IdentityProvider & { forgotten: number } {
    const provider = { forgotten: 0, token: async () => `token-${provider.forgotten}`, forget: () => void provider.forgotten++ };
    return provider;
  }
  const game = keep(fresh()).toSnapshot();

  it('reads, stores and erases the one game of the player the token names (IKI-11-R2, IKI-33-R2)', async () => {
    const { calls, fetcher } = server([() => new Response(JSON.stringify(game)), () => new Response(null, { status: 204 }), () => new Response(null, { status: 204 })]);
    const api = new SoloGameApi('https://api.example', identity(), fetcher);

    expect(await api.read()).toEqual(game);
    await api.store(game);
    await api.erase();

    expect(calls.map((call) => [call.method, call.url, call.authorization])).toEqual([
      ['GET', 'https://api.example/api/games/solo', 'Bearer token-0'],
      ['PUT', 'https://api.example/api/games/solo', 'Bearer token-0'],
      ['DELETE', 'https://api.example/api/games/solo', 'Bearer token-0'],
    ]);
    expect(JSON.parse(calls[1]!.body!)).toEqual(game);
  });

  it('gives null when the server has no game (IKI-11-R3)', async () => {
    const { fetcher } = server([() => new Response(null, { status: 404 })]);
    expect(await new SoloGameApi('', identity(), fetcher).read()).toBeNull();
  });

  it('fails when the server does not take the game, so that it is tried again (IKI-11-R4)', async () => {
    const { fetcher } = server([() => new Response(null, { status: 503 }), () => new Response(null, { status: 500 }), () => new Response(null, { status: 502 })]);
    const api = new SoloGameApi('', identity(), fetcher);
    await expect(api.store(game)).rejects.toThrow();
    await expect(api.read()).rejects.toThrow();
    await expect(api.erase()).rejects.toThrow();
  });

  it('asks for a new identity once when the token is refused (IKI-33-R5)', async () => {
    const { calls, fetcher } = server([() => new Response(null, { status: 401 }), () => new Response(null, { status: 204 })]);
    const who = identity();

    await new SoloGameApi('', who, fetcher).store(game);

    expect(who.forgotten).toBe(1);
    expect(calls.map((call) => call.authorization)).toEqual(['Bearer token-0', 'Bearer token-1']);
  });
});

describe('what stands behind the solo game', () => {
  it('is the browser alone in demo mode, and the browser with the server otherwise (IKI-30-R11)', () => {
    expect(createPorts(memoryStorage()).soloSync).toBeUndefined();
    const real = createPorts(memoryStorage(), { demo: false, apiBaseUrl: 'https://api.example', hubBaseUrl: 'https://api.example' });
    expect(real.soloSync).toBe(real.soloGames);
  });
});
