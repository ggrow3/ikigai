// Requirements: IKI-51-R10, IKI-51-R13, IKI-53-R15
import { describe, expect, it } from 'vitest';
import { builtScreens, galleryEntries, missingEntries, plannedScreens, sharedComponentEntries, unplannedEntries } from './screens';
import { galleryStates } from './states';

const ticketNumbers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `IKI-${from + i}`);

describe('planned screens', () => {
  it('cover every solo ticket from IKI-2 to IKI-10 and every multiplayer phase from IKI-17 to IKI-23 (IKI-51-R10)', () => {
    const covered = new Set(plannedScreens.flatMap((s) => s.tickets));
    for (const ticket of [...ticketNumbers(2, 10), ...ticketNumbers(17, 23)]) expect(covered, ticket).toContain(ticket);
  });

  it('each have an id of their own, a title, a group and the slice that builds them', () => {
    const ids = plannedScreens.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of plannedScreens) {
      expect(s.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(s.title.length).toBeGreaterThan(0);
      expect(['Solo', 'Multiplayer']).toContain(s.group);
      expect(s.slice).toBeGreaterThanOrEqual(1);
      expect(s.slice).toBeLessThanOrEqual(8);
      expect(s.tickets.length).toBeGreaterThan(0);
    }
  });

  it('put the solo screens in slices 1 to 3 and the multiplayer screens in slice 4 or later', () => {
    for (const s of plannedScreens) {
      if (s.group === 'Solo') expect(s.slice).toBeLessThanOrEqual(3);
      else expect(s.slice).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('gallery entries', () => {
  it('exist for every planned screen, and for nothing else (IKI-51-R13)', () => {
    expect(missingEntries(plannedScreens, galleryEntries)).toEqual([]);
    expect(unplannedEntries(plannedScreens, galleryEntries)).toEqual([]);
  });

  it('are reported by name when one is missing (IKI-51-R13)', () => {
    const { lobby: _removed, ...rest } = galleryEntries;
    expect(missingEntries(plannedScreens, rest)).toEqual(['lobby']);
  });

  it('are reported by name when one has no planned screen', () => {
    expect(unplannedEntries(plannedScreens, { ...galleryEntries, 'secret-screen': { built: false } })).toEqual(['secret-screen']);
  });
});

describe('gallery states', () => {
  it('exist for every built screen, each with a name of its own, and for no screen that is not built (IKI-51-R10, IKI-51-R11)', () => {
    expect(Object.keys(galleryStates).sort()).toEqual([...builtScreens].sort());
    for (const id of builtScreens) {
      const names = galleryStates[id]!.map((s) => s.name);
      expect(names.length).toBeGreaterThan(0);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('mark as built exactly the screens that are built', () => {
    expect(Object.entries(galleryEntries).filter(([, e]) => e.built).map(([id]) => id).sort()).toEqual([...builtScreens].sort());
    for (const id of builtScreens) expect(plannedScreens.some((s) => s.id === id)).toBe(true);
  });
});

describe('style guide entries', () => {
  it('exist for every shared component file, and for nothing else (IKI-53-R15)', () => {
    const files = Object.keys(import.meta.glob('../components/*.vue')).map((p) => p.replace(/^.*\/(.+)\.vue$/, '$1')).sort();
    expect(files.length).toBeGreaterThan(0);
    expect([...sharedComponentEntries].sort()).toEqual(files);
  });
});
