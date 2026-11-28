// Requirements: IKI-11-R3, IKI-11-R4, IKI-11-R6, IKI-11-R7, IKI-11-R8, IKI-2-R6
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { SoloGame } from '@/domain/reflection/soloGame';
import type { SaveState, SoloGameRepository, SoloGameSync } from '@/domain/reflection/soloGameRepository';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { exportFileName, exportSoloGame } from './exportSoloGame';
import { importSoloGame } from './importSoloGame';
import { refreshSoloGame } from './refreshSoloGame';

class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}

const deck = [{ kind: 'deck' as const, text: 'Growing veg' }, { kind: 'deck' as const, text: 'Fixing things' }];
function oneKept(): SoloGame {
  const result = SoloGame.withDeck('quick', deck).keepCurrent(['love', 'paid']);
  if (!result.ok) throw new Error(result.code);
  return result.game;
}

let repository: MemoryRepository;

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  providePorts({ soloGames: repository, random: seeded(4) });
});

describe('exportSoloGame', () => {
  it('gives the game as the text of a file named ikigai-cards.json (IKI-11-R7)', () => {
    useSoloStore().replace(oneKept());

    const exported = JSON.parse(exportSoloGame()!);

    expect(exportFileName).toBe('ikigai-cards.json');
    expect(exported).toEqual(oneKept().toSnapshot());
  });

  it('gives the saved game when none is on the table, and nothing when there is no game', () => {
    expect(exportSoloGame()).toBeNull();
    repository.saved = oneKept();
    expect(JSON.parse(exportSoloGame()!).cards).toHaveLength(1);
  });
});

describe('importSoloGame', () => {
  it('replaces the game with the one in the file and saves it (IKI-11-R8)', () => {
    useSoloStore().replace(SoloGame.withDeck('quick', deck));

    expect(importSoloGame(JSON.stringify(oneKept().toSnapshot()))).toBe(true);

    expect(useSoloStore().game!.cards).toHaveLength(1);
    expect(repository.saved!.cards[0]!.text.value).toBe('Growing veg');
    expect(repository.saves).toBe(1);
  });

  it('cleans what the file holds before using it (IKI-11-R6)', () => {
    const file = {
      ...oneKept().toSnapshot(), pos: 9999,
      cards: [{ id: 1, text: 'x'.repeat(500), source: 'nowhere', circles: ['love', 'bogus'] }, { id: 2, text: 'No circle', source: 'own', circles: [] }],
    };

    expect(importSoloGame(JSON.stringify(file))).toBe(true);

    const game = useSoloStore().game!;
    expect(game.cards).toHaveLength(1);
    expect(game.cards[0]!.text.value).toHaveLength(80);
    expect(game.cards[0]!.source).toBe('own');
    expect(game.cards[0]!.circles.key).toBe('love');
    expect(game.position).toBe(deck.length);
  });

  it.each([
    ['text that is not JSON', 'not a game'],
    ['another version', JSON.stringify({ ...oneKept().toSnapshot(), v: 2 })],
    ['a game with no deck', JSON.stringify({ ...oneKept().toSnapshot(), deck: [] })],
    ['a file of 2 MB or more', JSON.stringify({ ...oneKept().toSnapshot(), padding: 'x'.repeat(2_000_000) })],
  ])('keeps the current game when the file holds %s (IKI-2-R6)', (_, fileText) => {
    const before = SoloGame.withDeck('quick', deck);
    useSoloStore().replace(before);

    expect(importSoloGame(fileText)).toBe(false);

    expect(useSoloStore().game).toBe(before);
    expect(repository.saves).toBe(0);
  });
});

describe('refreshSoloGame', () => {
  function sync(answer: SoloGame | undefined) {
    let tell: (state: SaveState) => void = () => undefined;
    const port: SoloGameSync & { refreshes: number; listeners: number } = {
      refreshes: 0,
      listeners: 0,
      refresh: async () => { port.refreshes++; return answer; },
      onState: (listener) => { port.listeners++; tell = listener; return () => undefined; },
    };
    return { port, tell: (state: SaveState) => tell(state) };
  }

  it('does nothing where the game is kept in the browser only', async () => {
    useSoloStore().replace(oneKept());
    await refreshSoloGame();
    expect(useSoloStore().game!.cards).toHaveLength(1);
    expect(useSoloStore().saveState).toBe('saved');
  });

  it('shows the game the server has when that is the one to show (IKI-11-R3)', async () => {
    const { port } = sync(oneKept());
    providePorts({ soloGames: repository, soloSync: port, random: seeded(4) });

    await refreshSoloGame();

    expect(useSoloStore().game!.cards).toHaveLength(1);
  });

  it('keeps what is on the table when the browser copy stands', async () => {
    const { port } = sync(undefined);
    providePorts({ soloGames: repository, soloSync: port, random: seeded(4) });
    const before = SoloGame.withDeck('quick', deck);
    useSoloStore().replace(before);

    await refreshSoloGame();

    expect(useSoloStore().game).toBe(before);
  });

  it('tells the store whether the latest game has been saved, and listens only once (IKI-11-R4)', async () => {
    const { port, tell } = sync(undefined);
    providePorts({ soloGames: repository, soloSync: port, random: seeded(4) });

    await refreshSoloGame();
    await refreshSoloGame();
    tell('unsaved');

    expect(useSoloStore().saveState).toBe('unsaved');
    expect(port.listeners).toBe(1);
    expect(port.refreshes).toBe(2);
    tell('saved');
    expect(useSoloStore().saveState).toBe('saved');
  });
});
