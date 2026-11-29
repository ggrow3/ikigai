// @vitest-environment node
// Requirements: IKI-62-R24, IKI-62-R26, IKI-62-R27, IKI-62-R28
import { describe, expect, it } from 'vitest';
import type { Circle } from '../shared/circle';
import { Voyage } from './voyage';
import { islandRemark, logbookLimit, logbookOf } from './voyageRemarks';
import { atDock, done, still, testDock, toTheReturn, visit } from './voyageSupport';

type Cards = Record<string, Circle[]>;
/** A voyage that has arrived with these cards aboard, each in these circles. */
const arrivedWith = (cards: Cards, dock: readonly string[] = testDock) =>
  Voyage.restore({ stage: 'arrived', island: 3, at: 99, aboard: Object.entries(cards).map(([text, circles]) => ({ text, circles })) }, dock)!;
const kinds = (cards: Cards) => logbookOf(arrivedWith(cards)).remarks.map((remark) => remark.kind);

const six = testDock.slice(0, 6);
const firstIsland = (answers: Cards, cards: readonly string[] = six) => visit(done(atDock(cards).castOff(still)), answers);

describe('the remark after an island (IKI-62-R26)', () => {
  it('counts the cards that went in, and names the first of them', () => {
    const voyage = firstIsland({ 'Fixing what is broken': ['love'], 'Working with tools and machines': ['love'] });
    expect(islandRemark(voyage)).toEqual({ circle: 'love', wentIn: 2, of: 6, first: 'Fixing what is broken', thread: null });
  });

  it('names the thread that 3 or more of them share', () => {
    const voyage = firstIsland({
      'Making things with my hands': ['love'], 'Fixing what is broken': ['love'], 'Building software or websites': ['love'], 'Teaching someone a skill': ['love'],
    });
    expect(islandRemark(voyage)).toEqual({ circle: 'love', wentIn: 4, of: 6, first: 'Making things with my hands', thread: { thread: 'making', count: 3 } });
  });

  it('says that none went in', () => {
    expect(islandRemark(firstIsland({}))).toEqual({ circle: 'love', wentIn: 0, of: 6, first: null, thread: null });
  });

  it('gives a card the player wrote no thread', () => {
    let dock = atDock(['Making things with my hands', 'Fixing what is broken', 'Teaching someone a skill']);
    for (const own of ['Restoring old bikes', 'Mending fences', 'Darning socks']) dock = done(dock.writeCard(own));
    const voyage = visit(done(dock.castOff(still)), {
      'Making things with my hands': ['love'], 'Fixing what is broken': ['love'], 'Restoring old bikes': ['love'], 'Mending fences': ['love'], 'Darning socks': ['love'],
    });
    expect(islandRemark(voyage)).toMatchObject({ wentIn: 5, thread: null });
  });

  it('is about the circle of the island just visited, not an earlier one', () => {
    const answers: Cards = Object.fromEntries(six.map((card) => [card, ['love']]));
    answers['Teaching someone a skill'] = ['love', 'good'];
    const second = visit(done(firstIsland(answers).sailOn(still)), answers);
    expect(islandRemark(second)).toEqual({ circle: 'good', wentIn: 1, of: 6, first: 'Teaching someone a skill', thread: null });
  });
});

describe('the logbook (IKI-62-R27)', () => {
  it('starts with the cards in all four circles', () => {
    const logbook = logbookOf(arrivedWith({
      'Making music': ['love', 'good', 'needs', 'paid'], 'Leading a team': ['love'], 'Telling stories': ['love', 'good', 'needs', 'paid'],
    }));
    expect(logbook.remarks[0]).toEqual({ kind: 'centre', cards: ['Making music', 'Telling stories'] });
  });

  it('names the first card that missed only one circle, when none is in all four', () => {
    const logbook = logbookOf(arrivedWith({
      'Leading a team': ['love'], 'Making music': ['love', 'good', 'paid'], 'Telling stories': ['good', 'needs', 'paid'],
    }));
    expect(logbook.remarks[0]).toEqual({ kind: 'nearest', card: 'Making music', missed: 'needs' });
  });

  it('says nothing of the centre when no card is in three circles or more', () => {
    expect(kinds({ 'Making music': ['love', 'good'], 'Leading a team': ['love'] })).not.toContain('centre');
    expect(kinds({ 'Making music': ['love', 'good'], 'Leading a team': ['love'] })).not.toContain('nearest');
  });

  it('says which two circles share no card, where each holds 2 or more', () => {
    const cards: Cards = { 'Making music': ['love'], 'Telling stories': ['love'], 'Leading a team': ['paid'], 'Working with numbers': ['paid'] };
    expect(logbookOf(arrivedWith(cards)).remarks).toContainEqual({ kind: 'neverTogether', first: 'love', second: 'paid' });
    // One card in a circle is too few to say it of.
    expect(kinds({ 'Making music': ['love'], 'Telling stories': ['love'], 'Leading a team': ['paid'] })).not.toContain('neverTogether');
  });

  it('says it of the two circles that hold the most cards between them', () => {
    const cards: Cards = {
      'Making music': ['love'], 'Telling stories': ['love'], 'Leading a team': ['good'], 'Working with numbers': ['good'],
      'Caring for children': ['needs'], 'Looking after animals': ['needs'], 'Growing plants or food': ['needs'],
    };
    // Love and needs hold 5, good and needs hold 5 too, and love and good hold 4. Of two that are level the first is said.
    expect(logbookOf(arrivedWith(cards)).remarks).toContainEqual({ kind: 'neverTogether', first: 'love', second: 'needs' });
  });

  it('says which circle has its every card in another circle too, where it holds 2 or more', () => {
    const cards: Cards = { 'Making music': ['good', 'needs'], 'Telling stories': ['good', 'needs'], 'Leading a team': ['needs'] };
    expect(logbookOf(arrivedWith(cards)).remarks).toContainEqual({ kind: 'alwaysTogether', first: 'good', second: 'needs' });
    expect(kinds({ 'Making music': ['good', 'needs'], 'Leading a team': ['needs'] })).not.toContain('alwaysTogether');
  });

  it('names the thread that 3 or more cards aboard share', () => {
    const cards: Cards = { 'Making things with my hands': ['love'], 'Fixing what is broken': ['good'], 'Working with tools and machines': [], 'Making music': ['love'] };
    expect(logbookOf(arrivedWith(cards)).remarks).toContainEqual({ kind: 'thread', thread: 'making', count: 3, of: 4 });
    expect(kinds({ 'Making things with my hands': ['love'], 'Fixing what is broken': ['good'], 'Making music': ['love'] })).not.toContain('thread');
  });

  it('names the cards that went into no circle', () => {
    const cards: Cards = { 'Making music': [], 'Leading a team': ['love'], 'Telling stories': [] };
    expect(logbookOf(arrivedWith(cards)).remarks).toContainEqual({ kind: 'nowhere', cards: ['Making music', 'Telling stories'] });
  });

  it('names the fullest and the emptiest circle, where they differ', () => {
    const cards: Cards = { 'Making music': ['love', 'good', 'needs'], 'Leading a team': ['love', 'good', 'needs', 'paid'], 'Telling stories': ['love'] };
    expect(logbookOf(arrivedWith(cards)).remarks).toContainEqual({ kind: 'fullest', fullest: 'love', most: 3, emptiest: 'paid', least: 1 });
    expect(kinds({ 'Making music': ['love', 'good', 'needs', 'paid'] })).not.toContain('fullest');
  });

  it('holds at most four remarks, taken in the order of the ticket from those that apply', () => {
    const cards: Cards = {
      'Making things with my hands': ['love', 'good', 'needs'],
      'Fixing what is broken': ['love'],
      'Building software or websites': ['paid'],
      'Negotiating a fair deal': ['paid'],
      'Teaching someone a skill': ['good', 'needs'],
      'Making music': [],
      'Telling stories': ['love'],
    };
    expect(logbookLimit).toBe(4);
    expect(logbookOf(arrivedWith(cards)).remarks).toEqual([
      { kind: 'nearest', card: 'Making things with my hands', missed: 'paid' },
      { kind: 'neverTogether', first: 'love', second: 'paid' },
      { kind: 'alwaysTogether', first: 'good', second: 'needs' },
      { kind: 'thread', thread: 'making', count: 3, of: 7 },
    ]);
  });

  it('holds no remark where none applies', () => {
    expect(logbookOf(arrivedWith({ 'Making music': ['love'], 'Leading a team': ['good'], 'Working with numbers': ['needs'], 'Caring for children': ['paid'] })).remarks).toEqual([]);
  });
});

describe('what was left on the dock (IKI-62-R28)', () => {
  const aboardSix: Cards = Object.fromEntries(six.map((card) => [card, ['love']]));

  it('is listed in the order of the dock', () => {
    expect(logbookOf(arrivedWith(aboardSix)).left).toEqual(testDock.slice(6));
  });

  it('is said of a thread when every card of it was left and the dock held 2 or more', () => {
    // Leading and telling were each left whole, with 3 cards. Of two that are level the first thread is said.
    expect(logbookOf(arrivedWith(aboardSix)).leftThread).toEqual({ thread: 'leading', cards: ['Leading a team', 'Negotiating a fair deal', 'Selling something I believe in'] });
  });

  it('is not said of a thread of which one card came aboard, or of which the dock held one card', () => {
    const dock = ['Leading a team', 'Negotiating a fair deal', 'Making music', 'Solving a tricky puzzle'];
    expect(logbookOf(arrivedWith({ 'Solving a tricky puzzle': ['love'] }, dock)).leftThread).toEqual({ thread: 'leading', cards: ['Leading a team', 'Negotiating a fair deal'] });
    expect(logbookOf(arrivedWith({ 'Solving a tricky puzzle': ['love'], 'Leading a team': ['love'] }, dock)).leftThread).toBeNull();
  });

  it('does not hold a card that came back and was taken aboard', () => {
    const voyage = toTheReturn(aboardSix);
    const back = voyage.back!;
    expect(logbookOf(done(voyage.takeBack([]))).left).not.toContain(back);
    expect(logbookOf(done(voyage.letGo())).left).toContain(back);
  });
});

describe('every remark (IKI-62-R24)', () => {
  it('is worked out from the voyage alone, so the same voyage gives the same logbook', () => {
    const voyage = arrivedWith({
      'Making things with my hands': ['love', 'good', 'needs'], 'Fixing what is broken': ['love'], 'Building software or websites': ['paid'],
      'Negotiating a fair deal': ['paid'], 'Teaching someone a skill': ['good', 'needs'], 'Making music': [],
    });
    const again = Voyage.restore(JSON.parse(JSON.stringify(voyage.toSnapshot())), testDock)!;
    expect(logbookOf(again)).toEqual(logbookOf(voyage));
  });
});
