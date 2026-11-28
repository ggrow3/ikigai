// @vitest-environment node
// Requirements: IKI-50-R4, IKI-50-R8, IKI-14-R8, IKI-18-R4, IKI-18-R8
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { defaultSettings, settingsLimits } from './contract';
import { RoomView } from './roomView';
import { defaultSettingsOf, fewestPlayers, mostPlayers, rowFor, settingsLimitsOf, type RuleValues } from './ruleValues';
import { standardRules } from './standardRules';
import { player, snapshot } from './testSupport';
import { allocationFor, maxPlayers, minPlayers } from './variant';

/** A second rule set for the tests. Every one of its numbers differs from the standard rule set's. */
const house: RuleValues = {
  id: 'house', version: 3, name: 'House rules',
  variants: [
    { from: 3, to: 3, variant: 'Standard', slotsPerSubject: 4, authorsPerSubject: 2, votesPerCategory: 1 },
    { from: 4, to: 4, variant: 'Standard', slotsPerSubject: 3, authorsPerSubject: 3, votesPerCategory: 1 },
    { from: 5, to: 10, variant: 'LargeGroup', slotsPerSubject: 2, authorsPerSubject: 3, votesPerCategory: 2 },
  ],
  points: { perCircle: 2, perVote: 3 },
  timers: {
    writingSeconds: { default: 300, min: 120, max: 480 }, buildingSeconds: { default: 150, min: 90, max: 250 },
    votingSeconds: { default: 30, min: 10, max: 60 }, gallerySecondsPerBoard: 10, gallerySecondsCap: 60, revealSecondsPerBoard: 8,
  },
  choice: { percent: { default: 75, min: 50, max: 100 }, wholeHandBelow: 3 },
  showAuthors: false,
};

const published = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../rules/published/standard.v1.json', import.meta.url).href), 'utf8')) as {
  id: string; version: number; name: string; rules: Omit<RuleValues, 'id' | 'version' | 'name'>;
};

describe('the standard rule set the client carries', () => {
  it('is the published document, value for value (IKI-50-R4)', () => {
    expect(standardRules).toEqual({ id: published.id, version: published.version, name: published.name, ...published.rules });
  });

  it('gives the settings and limits of the tickets (IKI-14-R8)', () => {
    expect(defaultSettings).toEqual({ writingMinutes: 6, buildingMinutes: 3, votingSeconds: 45, choicePercent: 50, showAuthors: true });
    expect(settingsLimits).toEqual({
      writingMinutes: { min: 3, max: 10 }, buildingMinutes: { min: 2, max: 5 }, votingSeconds: { min: 20, max: 90 }, choicePercent: { min: 25, max: 100 },
    });
    expect([minPlayers, maxPlayers]).toEqual([2, 16]);
  });
});

describe('reading rule values', () => {
  it('finds the row for a number of players, and none outside the table', () => {
    expect([3, 4, 5, 10].map((n) => rowFor(house, n)!.variant)).toEqual(['Standard', 'Standard', 'LargeGroup', 'LargeGroup']);
    expect([2, 11, 4.5, Number.NaN].map((n) => rowFor(house, n))).toEqual([null, null, null, null]);
    expect([fewestPlayers(house), mostPlayers(house)]).toEqual([3, 10]);
  });

  it('gives the allocation of the rule values it is handed (IKI-18-R8)', () => {
    expect(allocationFor(5, house)).toEqual({ variant: 'LargeGroup', perSubject: 2, cardsEach: 6 });
    expect(allocationFor(5)).toEqual({ variant: 'Standard', perSubject: 3, cardsEach: 12 });
    expect(allocationFor(2, house)).toBeNull();
  });

  it('turns the timer ranges into whole minutes that lie inside them (IKI-14-R8)', () => {
    expect(settingsLimitsOf(house)).toEqual({
      writingMinutes: { min: 2, max: 8 }, buildingMinutes: { min: 2, max: 4 }, votingSeconds: { min: 10, max: 60 }, choicePercent: { min: 50, max: 100 },
    });
    expect(defaultSettingsOf(house)).toEqual({ writingMinutes: 5, buildingMinutes: 2, votingSeconds: 30, choicePercent: 75, showAuthors: false });
  });
});

describe('a room view and its rule values (IKI-50-R8)', () => {
  it('takes them from the snapshot', () => {
    const room = RoomView.fromSnapshot(snapshot({ rules: house }));
    expect(room.rules).toEqual(house);
    expect(room.settingsLimits.writingMinutes).toEqual({ min: 2, max: 8 });
    // Four players under the house rules write 3 cards about each of the other 3.
    expect(room.allocation).toEqual({ variant: 'Standard', perSubject: 3, cardsEach: 9 });
  });

  it('needs as many players to start as the rule values say (IKI-18-R4)', () => {
    const two = [player(0, 'Ana'), player(1, 'Ben')];
    expect(RoomView.fromSnapshot(snapshot({ players: two, rules: house })).canStart).toBe(false);
    expect(RoomView.fromSnapshot(snapshot({ players: two, rules: house })).allocation).toBeNull();
    expect(RoomView.fromSnapshot(snapshot({ players: [...two, player(2, 'Cy')], rules: house })).canStart).toBe(true);
    expect(RoomView.fromSnapshot(snapshot({ players: two, rules: standardRules })).canStart).toBe(true);
  });

  it('keeps them through the events of a match', () => {
    const room = RoomView.fromSnapshot(snapshot({ rules: house })).apply({ type: 'PhaseChanged', version: 2, phase: 'Writing', deadline: null, variant: 'Standard' })!;
    expect(room.rules.points).toEqual({ perCircle: 2, perVote: 3 });
  });

  it('reads a snapshot that carries none as the standard rule set', () => {
    const room = RoomView.fromSnapshot(snapshot());
    expect(room.rules).toEqual(standardRules);
    expect(room.settingsLimits).toEqual(settingsLimits);
    expect(room.allocation).toEqual({ variant: 'Standard', perSubject: 4, cardsEach: 12 });
  });
});
