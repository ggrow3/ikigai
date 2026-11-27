// Requirements: IKI-2-R5, IKI-2-R6, IKI-3-R4, IKI-4-R6
import { describe, expect, it } from 'vitest';
import { SoloGame } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import { LocalSoloGameRepository, storageKey } from './localSoloGameRepository';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const broken = {
  getItem: () => { throw new Error('storage is switched off'); },
  setItem: () => { throw new Error('storage is full'); },
  removeItem: () => { throw new Error('storage is switched off'); },
};

describe('LocalSoloGameRepository', () => {
  it('saves under the key the prototype used', () => {
    expect(storageKey).toBe('ikigai-game-v1');
  });

  it('gives back the game it saved, with the deck in the same order (IKI-3-R4, IKI-4-R6)', () => {
    const storage = memoryStorage();
    const game = SoloGame.start('quick', seeded(2)).discardCurrent();
    if (!game.ok) throw new Error(game.code);
    new LocalSoloGameRepository(storage).save(game.game);
    const loaded = new LocalSoloGameRepository(storage).load();
    expect(loaded!.toSnapshot()).toEqual(game.game.toSnapshot());
    expect(JSON.parse(storage.items.get(storageKey)!)).toEqual(game.game.toSnapshot());
  });

  it('has nothing to load when nothing was saved', () => {
    expect(new LocalSoloGameRepository(memoryStorage()).load()).toBeNull();
  });

  it('treats text that is not a saved game as nothing saved (IKI-2-R6)', () => {
    expect(new LocalSoloGameRepository(memoryStorage({ [storageKey]: '{"hello":1}' })).load()).toBeNull();
    expect(new LocalSoloGameRepository(memoryStorage({ [storageKey]: 'not json' })).load()).toBeNull();
  });

  it('forgets the game when it is removed', () => {
    const storage = memoryStorage();
    const repository = new LocalSoloGameRepository(storage);
    repository.save(SoloGame.start('quick', seeded(2)));
    repository.remove();
    expect(repository.load()).toBeNull();
    expect(storage.items.size).toBe(0);
  });

  it('carries on without failing when storage cannot be used', () => {
    const repository = new LocalSoloGameRepository(broken);
    expect(repository.load()).toBeNull();
    expect(() => repository.save(SoloGame.start('quick', seeded(2)))).not.toThrow();
    expect(() => repository.remove()).not.toThrow();
  });
});
