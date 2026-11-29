// @vitest-environment node
// Requirements: IKI-62-R2, IKI-62-R4, IKI-62-R5, IKI-62-R7, IKI-62-R8, IKI-62-R9, IKI-62-R10, IKI-62-R12, IKI-62-R13,
// IKI-62-R15, IKI-62-R16, IKI-62-R17, IKI-62-R18, IKI-62-R19, IKI-62-R20, IKI-62-R21, IKI-62-R30
import { describe, expect, it } from 'vitest';
import { deckCards } from '@/data/deck';
import type { Circle } from '../shared/circle';
import { seeded } from './testSupport';
import { islands, Voyage, voyageSizes } from './voyage';
import { arrived, atDock, done, still, testDock, toTheReturn, visit } from './voyageSupport';

const six = testDock.slice(0, 6);
const texts = (voyage: Voyage) => voyage.aboard.map((card) => card.text);
const circlesOf = (voyage: Voyage, text: string) => voyage.aboard.find((card) => card.text === text)!.circles;

describe('the sizes of a voyage', () => {
  it('are 20 cards on the dock and 6 to 12 aboard', () => {
    expect(voyageSizes).toMatchObject({ dock: 20, least: 6, most: 12 });
  });
});

describe('a voyage at the dock', () => {
  it('starts with 20 different deck cards on the dock and none aboard (IKI-62-R2)', () => {
    const voyage = Voyage.start(seeded(7));
    expect(voyage.stage).toBe('dock');
    expect(voyage.dock).toHaveLength(20);
    expect(new Set(voyage.dock).size).toBe(20);
    expect(voyage.dock.every((card) => deckCards.includes(card))).toBe(true);
    expect(voyage.aboard).toEqual([]);
    expect(voyage.left).toEqual(voyage.dock);
  });

  it('lays out other cards for another game (IKI-62-R2)', () => {
    expect(Voyage.start(seeded(7)).dock).not.toEqual(Voyage.start(seeded(8)).dock);
  });

  it('takes a card of the dock aboard, and puts it back ashore (IKI-62-R4)', () => {
    const taken = done(Voyage.onDock(testDock).takeAboard('Making music'));
    expect(taken.aboard).toEqual([{ text: 'Making music', own: false, circles: [] }]);
    expect(taken.left).not.toContain('Making music');

    const back = done(taken.putAshore('Making music'));
    expect(back.aboard).toEqual([]);
    expect(back.left).toContain('Making music');
  });

  it('refuses a card that is not on the dock, is aboard already, or is not aboard (IKI-62-R4)', () => {
    const voyage = atDock(['Making music']);
    expect(voyage.takeAboard('Juggling')).toEqual({ ok: false, code: 'NotOnDock' });
    expect(voyage.takeAboard('Making music')).toEqual({ ok: false, code: 'AlreadyAboard' });
    expect(voyage.putAshore('Telling stories')).toEqual({ ok: false, code: 'NotAboard' });
  });

  it('takes a card the player wrote aboard at once, with its words cleaned (IKI-62-R5)', () => {
    const voyage = done(Voyage.onDock(testDock).writeCard('  Restoring   old bikes '));
    expect(voyage.aboard).toEqual([{ text: 'Restoring old bikes', own: true, circles: [] }]);
    expect(voyage.writeCard('Restoring old bikes')).toEqual({ ok: false, code: 'AlreadyAboard' });
    // A card the player wrote that is put ashore is gone: it was never on the dock.
    expect(done(voyage.putAshore('Restoring old bikes')).left).toEqual(testDock);
  });

  it('refuses a written card of no words, or of more than 80 characters (IKI-62-R5)', () => {
    const voyage = Voyage.onDock(testDock);
    expect(voyage.writeCard('   ')).toEqual({ ok: false, code: 'TextInvalid' });
    expect(voyage.writeCard('x'.repeat(81))).toEqual({ ok: false, code: 'TextInvalid' });
    expect(done(voyage.writeCard('x'.repeat(80))).aboard).toHaveLength(1);
  });

  it('takes the dock card when the player writes the words of one', () => {
    const voyage = done(Voyage.onDock(testDock).writeCard('Making music'));
    expect(voyage.aboard).toEqual([{ text: 'Making music', own: false, circles: [] }]);
  });

  it('holds at most 12 cards (IKI-62-R7)', () => {
    const full = atDock(testDock.slice(0, 12));
    expect(full.isFull).toBe(true);
    expect(full.takeAboard(testDock[12]!)).toEqual({ ok: false, code: 'ShipFull' });
    expect(full.writeCard('Restoring old bikes')).toEqual({ ok: false, code: 'ShipFull' });
    expect(atDock(testDock.slice(0, 11)).isFull).toBe(false);
  });

  it('cannot cast off with fewer than 6 cards aboard (IKI-62-R8)', () => {
    const five = atDock(testDock.slice(0, 5));
    expect(five.canCastOff).toBe(false);
    expect(five.castOff(still)).toEqual({ ok: false, code: 'TooFewAboard' });
    expect(atDock(six).canCastOff).toBe(true);
  });

  it('casts off to the first island, with the cards aboard shuffled (IKI-62-R9)', () => {
    const voyage = done(atDock(testDock.slice(0, 12)).castOff(seeded(5)));
    expect(voyage.stage).toBe('island');
    expect([voyage.island, voyage.at, voyage.circle]).toEqual([0, 0, 'love']);
    expect([...texts(voyage)].sort()).toEqual([...testDock.slice(0, 12)].sort());
    expect(texts(voyage)).not.toEqual(testDock.slice(0, 12));
    expect(voyage.current).toEqual(voyage.aboard[0]);
  });

  it('can take or write no card once it has cast off', () => {
    const voyage = done(atDock(six).castOff(still));
    expect(voyage.takeAboard(testDock[7]!)).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.putAshore(six[0]!)).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.writeCard('Restoring old bikes')).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.castOff(still)).toEqual({ ok: false, code: 'WrongStage' });
  });
});

describe('an island', () => {
  const sailing = () => done(atDock(six).castOff(still));

  it('is one of four, one for each circle, in the order love, good, needs, paid (IKI-62-R10)', () => {
    expect(islands).toEqual(['love', 'good', 'needs', 'paid']);
    let voyage = sailing();
    const visited: Circle[] = [];
    for (let island = 0; island < 3; island++) {
      visited.push(voyage.circle);
      voyage = done(visit(voyage, {}).sailOn(still));
    }
    visited.push(done(voyage.letGo()).circle);
    expect(visited).toEqual(['love', 'good', 'needs', 'paid']);
  });

  it('puts a card in its circle when it goes in, and shows the next card (IKI-62-R12)', () => {
    const voyage = done(sailing().decide(true));
    expect(circlesOf(voyage, six[0]!)).toEqual(['love']);
    expect(voyage.at).toBe(1);
    expect(voyage.current!.text).toBe(six[1]);
  });

  it('leaves a card out of its circle when it does not go in, and shows the next card (IKI-62-R13)', () => {
    const voyage = done(sailing().decide(false));
    expect(circlesOf(voyage, six[0]!)).toEqual([]);
    expect(voyage.current!.text).toBe(six[1]);
  });

  it('takes back the most recent decision made at this island (IKI-62-R15)', () => {
    const two = done(done(sailing().decide(true)).decide(true));
    const one = done(two.undo());
    expect(one.at).toBe(1);
    expect(one.current!.text).toBe(six[1]);
    expect(circlesOf(one, six[1]!)).toEqual([]);
    expect(circlesOf(one, six[0]!)).toEqual(['love']);
  });

  it('has nothing to take back before its first decision, and never reaches back to an earlier island (IKI-62-R15)', () => {
    expect(sailing().canUndo).toBe(false);
    expect(sailing().undo()).toEqual({ ok: false, code: 'NothingToUndo' });

    const second = done(visit(sailing(), { [six[0]!]: ['love'] }).sailOn(still));
    expect(second.canUndo).toBe(false);
    expect(second.undo()).toEqual({ ok: false, code: 'NothingToUndo' });
    expect(circlesOf(second, six[0]!)).toEqual(['love']);
  });

  it('is finished when every card aboard has been decided there (IKI-62-R16)', () => {
    const voyage = visit(sailing(), {});
    expect(voyage.islandFinished).toBe(true);
    expect(voyage.current).toBeNull();
    expect(voyage.decide(true)).toEqual({ ok: false, code: 'NoCardOnTable' });
    // The last decision can still be taken back.
    expect(done(voyage.undo()).current!.text).toBe(six[5]);
  });

  it('cannot be left before it is finished (IKI-62-R16)', () => {
    expect(sailing().islandFinished).toBe(false);
    expect(sailing().sailOn(still)).toEqual({ ok: false, code: 'IslandNotFinished' });
  });

  it('gives way to the next island, with the cards aboard shuffled again (IKI-62-R17)', () => {
    const cast = done(atDock(testDock.slice(0, 12)).castOff(still));
    const next = done(visit(cast, { [testDock[0]!]: ['love'] }).sailOn(seeded(9)));
    expect([next.stage, next.island, next.at, next.circle]).toEqual(['island', 1, 0, 'good']);
    expect([...texts(next)].sort()).toEqual([...texts(cast)].sort());
    expect(texts(next)).not.toEqual(texts(cast));
    // A card keeps the circles it went into.
    expect(circlesOf(next, testDock[0]!)).toEqual(['love']);
  });

  it('keeps the circles of a card in the order of the islands', () => {
    const answers: Record<string, Circle[]> = Object.fromEntries(six.map((card) => [card, []]));
    answers[six[0]!] = ['paid', 'love', 'needs'];
    expect(circlesOf(arrived(answers), six[0]!)).toEqual(['love', 'needs', 'paid']);
  });
});

describe('the card that comes back', () => {
  const answers = Object.fromEntries(six.map((card) => [card, ['love'] as Circle[]]));

  it('is one card left on the dock, brought back when the player sails on from the third island (IKI-62-R18)', () => {
    const voyage = toTheReturn(answers);
    expect(voyage.stage).toBe('return');
    expect(voyage.back).toBe(testDock[19]);
    expect(voyage.current).toBeNull();
    expect(texts(voyage)).not.toContain(voyage.back);
  });

  it('is chosen at random from the cards left (IKI-62-R18)', () => {
    const finished = visit(done(visit(done(visit(done(atDock(six).castOff(still)), answers).sailOn(still)), answers).sailOn(still)), answers);
    const backs = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => done(finished.sailOn(seeded(seed))).back));
    expect(backs.size).toBeGreaterThan(1);
    for (const back of backs) expect(finished.left).toContain(back);
  });

  it('sails on with the others when it is taken aboard, in the circles chosen for the three islands visited (IKI-62-R19)', () => {
    const voyage = done(toTheReturn(answers).takeBack(['needs', 'love']));
    expect([voyage.stage, voyage.island, voyage.at, voyage.circle]).toEqual(['island', 3, 0, 'paid']);
    expect(voyage.back).toBeNull();
    expect(voyage.aboard).toHaveLength(7);
    expect(voyage.aboard[6]).toEqual({ text: testDock[19], own: false, circles: ['love', 'needs'] });
    expect(voyage.left).not.toContain(testDock[19]);
  });

  it('may be taken aboard in none of the three circles', () => {
    expect(done(toTheReturn(answers).takeBack([])).aboard[6]!.circles).toEqual([]);
  });

  it('cannot be put in the circle of the island still to come, or in a circle that is none (IKI-62-R19)', () => {
    const voyage = toTheReturn(answers);
    expect(voyage.takeBack(['paid'])).toEqual({ ok: false, code: 'CircleInvalid' });
    expect(voyage.takeBack(['bogus' as Circle])).toEqual({ ok: false, code: 'CircleInvalid' });
  });

  it('stays on the dock when it is let go (IKI-62-R20)', () => {
    const voyage = done(toTheReturn(answers).letGo());
    expect([voyage.stage, voyage.island, voyage.at]).toEqual(['island', 3, 0]);
    expect(voyage.back).toBeNull();
    expect(voyage.aboard).toHaveLength(6);
    expect(voyage.left).toContain(testDock[19]);
  });

  it('waits for its decision: no card is decided and no island left meanwhile', () => {
    const voyage = toTheReturn(answers);
    expect(voyage.decide(true)).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.sailOn(still)).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.undo()).toEqual({ ok: false, code: 'WrongStage' });
  });

  it('comes at no other time', () => {
    const first = done(atDock(six).castOff(still));
    expect(first.takeBack([])).toEqual({ ok: false, code: 'WrongStage' });
    expect(first.letGo()).toEqual({ ok: false, code: 'WrongStage' });
    expect(done(visit(first, answers).sailOn(still)).stage).toBe('island');
  });
});

describe('the arrival', () => {
  const answers = Object.fromEntries(six.map((card) => [card, ['love', 'paid'] as Circle[]]));

  it('comes when the player sails on from the fourth island (IKI-62-R21)', () => {
    const voyage = arrived(answers);
    expect(voyage.stage).toBe('arrived');
    expect(voyage.aboard.every((card) => card.circles.join('+') === 'love+paid')).toBe(true);
  });

  it('ends the voyage: nothing more is decided, taken back or sailed to', () => {
    const voyage = arrived(answers);
    expect(voyage.decide(true)).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.undo()).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.sailOn(still)).toEqual({ ok: false, code: 'WrongStage' });
    expect(voyage.current).toBeNull();
  });
});

describe('a saved voyage', () => {
  const answers = Object.fromEntries(six.map((card, index) => [card, (index % 2 ? ['love'] : ['love', 'good']) as Circle[]]));
  const stages: [string, () => Voyage][] = [
    ['at the dock', () => done(atDock(six).writeCard('Restoring old bikes'))],
    ['at an island', () => done(done(visit(done(atDock(six).castOff(still)), answers).sailOn(still)).decide(true))],
    ['with the card that came back', () => toTheReturn(answers)],
    ['arrived', () => arrived(answers)],
  ];

  it.each(stages)('is read back as it was: %s (IKI-62-R30)', (_, make) => {
    const voyage = make();
    const saved = JSON.parse(JSON.stringify(voyage.toSnapshot())) as unknown;
    const restored = Voyage.restore(saved, testDock)!;
    expect(restored.toSnapshot()).toEqual(voyage.toSnapshot());
    expect([restored.stage, restored.island, restored.at, restored.back]).toEqual([voyage.stage, voyage.island, voyage.at, voyage.back]);
    expect(restored.aboard).toEqual(voyage.aboard);
  });

  it('holds the stage, the island, the place and the cards aboard with their circles (IKI-62-R30)', () => {
    const voyage = done(done(visit(done(atDock(six).castOff(still)), answers).sailOn(still)).decide(true));
    expect(voyage.toSnapshot()).toEqual({
      stage: 'island', island: 1, at: 1,
      aboard: six.map((text, index) => ({ text, circles: index === 0 ? ['love', 'good'] : ['love'] })),
    });
  });

  it('marks a card the player wrote, and holds the card that came back while it waits (IKI-62-R30)', () => {
    expect(done(Voyage.onDock(testDock).writeCard('Restoring old bikes')).toSnapshot().aboard).toEqual([{ text: 'Restoring old bikes', own: true, circles: [] }]);
    expect(toTheReturn(answers).toSnapshot().back).toBe(testDock[19]);
    expect('back' in arrived(answers).toSnapshot()).toBe(false);
  });

  it('is put right where it cannot be right (IKI-62-R30)', () => {
    const restored = Voyage.restore({
      stage: 'island', island: 1, at: 1,
      aboard: [
        { text: 'Making music', own: true, circles: ['love', 'good', 'paid'] },
        { text: 'Restoring old bikes', circles: ['love', 'good'] },
        { text: 'Making music', circles: [] },
        { text: '', circles: ['love'] },
      ],
    }, testDock)!;
    expect(restored.aboard).toEqual([
      // A card of the dock is not the player's own, and it is in no circle of an island still to come.
      { text: 'Making music', own: false, circles: ['love', 'good'] },
      // A card that is not on the dock is the player's own. It has not been decided at this island yet.
      { text: 'Restoring old bikes', own: true, circles: ['love'] },
    ]);
  });

  it('has no card in a circle while it is at the dock', () => {
    const restored = Voyage.restore({ stage: 'dock', island: 2, at: 5, aboard: [{ text: 'Making music', circles: ['love'] }] }, testDock)!;
    expect([restored.stage, restored.island, restored.at]).toEqual(['dock', 0, 0]);
    expect(restored.aboard).toEqual([{ text: 'Making music', own: false, circles: [] }]);
  });

  it('goes to the fourth island when the card that came back cannot be right', () => {
    const aboard = six.map((text) => ({ text, circles: ['love'] }));
    for (const back of [undefined, 'Juggling', six[0]]) {
      const restored = Voyage.restore({ stage: 'return', island: 3, at: 0, aboard, back }, testDock)!;
      expect([restored.stage, restored.island, restored.at, restored.back]).toEqual(['island', 3, 0, null]);
    }
    expect(Voyage.restore({ stage: 'return', island: 0, at: 4, aboard, back: testDock[19] }, testDock)!.back).toBe(testDock[19]);
  });

  it('has arrived with every card decided at every island', () => {
    const restored = Voyage.restore({ stage: 'arrived', island: 0, at: 0, aboard: [{ text: 'Making music', circles: ['paid'] }] }, testDock)!;
    expect([restored.stage, restored.island, restored.at]).toEqual(['arrived', 3, 1]);
    expect(restored.aboard[0]!.circles).toEqual(['paid']);
  });

  it('is nothing when it is not a voyage at all', () => {
    for (const saved of [null, undefined, 7, 'voyage', [], { stage: 'island' }, { aboard: 'x' }]) expect(Voyage.restore(saved, testDock)).toBeNull();
  });
});
