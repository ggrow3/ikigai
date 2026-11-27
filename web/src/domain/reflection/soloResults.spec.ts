// Requirements: IKI-8-R1, IKI-8-R2, IKI-8-R3, IKI-8-R4, IKI-10-R1, IKI-10-R2, IKI-10-R3, IKI-10-R4, IKI-10-R5, IKI-10-R6
import { describe, expect, it } from 'vitest';
import type { Circle } from '../shared/circle';
import { CircleSet } from '../shared/circleSet';
import { soloCard, type CardSource, type SoloCard } from './soloGame';
import { resultsOf, tagOf } from './soloResults';

let nextId = 1;
/** Cards in the circles given, written "love+good", one for each key. */
function cards(...keys: string[]): SoloCard[] {
  return keys.map((key) => soloCard(nextId++, `Card in ${key}`, 'deck', key.split('+') as Circle[]));
}
function card(key: string, source: CardSource, text = 'A card'): SoloCard {
  return soloCard(nextId++, text, source, key.split('+') as Circle[]);
}
const ikigai = 'love+good+needs+paid';

describe('grouping by region', () => {
  it('has a group for each of the 15 regions, empty ones too (IKI-8-R1)', () => {
    const results = resultsOf([]);
    expect(results.groups.size).toBe(15);
    expect([...results.groups.keys()].sort()).toEqual(CircleSet.all().map((s) => s.key).sort());
    for (const group of results.groups.values()) expect(group.cards).toEqual([]);
  });

  it('puts each card in the one region of its circles, whatever order they were stored in (IKI-8-R1)', () => {
    const results = resultsOf([soloCard(1, 'Mending', 'deck', ['paid', 'love', 'good'])]);
    expect(results.groups.get('love+good+paid')!.cards.map((c) => c.text)).toEqual(['Mending']);
    expect([...results.groups.values()].filter((g) => g.cards.length > 0)).toHaveLength(1);
    expect(results.total).toBe(1);
  });

  it('names each region as IKI-8 does (IKI-8-R2)', () => {
    const results = resultsOf(cards(...CircleSet.all().map((s) => s.key)));
    expect(results.groups.get('love+good')!.region.name).toBe('Passion');
    expect(results.groups.get('good+needs+paid')!.region.note).toBe('Dependable and useful, but it does not light you up.');
    for (const group of results.groups.values()) expect(group.cards).toHaveLength(1);
  });

  it('keeps cards in the order they were kept', () => {
    const results = resultsOf([card('love', 'deck', 'First'), card('good', 'deck', 'Other'), card('love', 'deck', 'Second')]);
    expect(results.groups.get('love')!.cards.map((c) => c.text)).toEqual(['First', 'Second']);
  });

  it('gives each group the circles of its region in the fixed order', () => {
    expect(resultsOf([]).groups.get('love+needs+paid')!.circles).toEqual(['love', 'needs', 'paid']);
  });
});

describe('card tags', () => {
  it('tag own and prompt cards as yours, friend cards as friend and deck cards not at all (IKI-10-R3)', () => {
    expect(tagOf('own')).toBe('yours');
    expect(tagOf('prompt')).toBe('yours');
    expect(tagOf('friend')).toBe('friend');
    expect(tagOf('deck')).toBeNull();
  });

  it('are carried by the cards of the results (IKI-10-R3)', () => {
    const results = resultsOf([card('love', 'friend'), card('love', 'own'), card('love', 'deck')]);
    expect(results.groups.get('love')!.cards.map((c) => c.tag)).toEqual(['friend', 'yours', null]);
  });
});

describe('the lead', () => {
  it('tells the player to go back when nothing is kept (IKI-10-R6)', () => {
    expect(resultsOf([]).lead).toEqual({ kind: 'nothingKept' });
  });

  it('counts the ikigai candidates when a card is in all four circles (IKI-10-R4)', () => {
    expect(resultsOf(cards(ikigai)).lead).toEqual({ kind: 'ikigai', count: 1 });
    expect(resultsOf(cards(ikigai, 'love+good', 'love+good', 'love+good', ikigai)).lead).toEqual({ kind: 'ikigai', count: 2 });
  });

  it('names the overlap with the most cards when none is in all four (IKI-10-R5)', () => {
    const lead = resultsOf(cards('love+good', 'love+good', 'love+good', 'love+needs', 'love')).lead;
    expect(lead).toMatchObject({ kind: 'fullestOverlap', count: 3 });
    expect(lead.kind === 'fullestOverlap' && lead.region.name).toBe('Passion');
  });

  it('names the overlap with more circles when two tie on count (IKI-10-R5)', () => {
    const lead = resultsOf(cards('love+good', 'good+needs+paid', 'love+good', 'good+needs+paid')).lead;
    expect(lead.kind === 'fullestOverlap' && lead.region.key).toBe('good+needs+paid');
    expect(lead).toMatchObject({ count: 2 });
  });

  it('does not let a single circle with more cards beat an overlap (IKI-10-R5)', () => {
    const lead = resultsOf(cards('love', 'love', 'love', 'needs+paid')).lead;
    expect(lead.kind === 'fullestOverlap' && lead.region.name).toBe('Vocation');
    expect(lead).toMatchObject({ count: 1 });
  });

  it('counts an opposite pair as an overlap (IKI-10-R5)', () => {
    const lead = resultsOf(cards('love+paid', 'love+paid', 'love+good')).lead;
    expect(lead.kind === 'fullestOverlap' && lead.region.name).toBe('Loved and paid');
  });

  it('takes the first in the summary order when overlaps tie on count and circles', () => {
    const lead = resultsOf(cards('needs+paid', 'love+needs', 'good+needs')).lead;
    expect(lead.kind === 'fullestOverlap' && lead.region.name).toBe('Mission');
  });

  it('asks which other circles each card could fit when every card is in one circle only', () => {
    expect(resultsOf(cards('love', 'paid')).lead).toEqual({ kind: 'noOverlap' });
  });
});

describe('the summary sections', () => {
  it('come in the fixed order, each with its regions in the fixed order (IKI-10-R1)', () => {
    const everything = [...CircleSet.all().map((s) => s.key)].reverse();
    const sections = resultsOf(cards(...everything)).sections;
    expect(sections.map((s) => s.id)).toEqual(['ikigai', 'twoCircles', 'oneCircleAway', 'nearlyThere', 'oneCircleSoFar']);
    expect(sections.map((s) => s.groups.map((g) => g.region.key))).toEqual([
      [ikigai],
      ['love+good', 'love+needs', 'good+paid', 'needs+paid'],
      ['love+good+needs', 'love+good+paid', 'love+needs+paid', 'good+needs+paid'],
      ['love+paid', 'good+needs'],
      ['love', 'good', 'needs', 'paid'],
    ]);
  });

  it('always show Ikigai, even with no cards at all (IKI-10-R2)', () => {
    const sections = resultsOf([]).sections;
    expect(sections.map((s) => s.id)).toEqual(['ikigai']);
    expect(sections[0]!.groups).toHaveLength(1);
    expect(sections[0]!.groups[0]!.cards).toEqual([]);
  });

  it('leave out every other section that has no cards (IKI-10-R2)', () => {
    const sections = resultsOf(cards('love+good', 'paid')).sections;
    expect(sections.map((s) => s.id)).toEqual(['ikigai', 'twoCircles', 'oneCircleSoFar']);
  });

  it('leave out the regions of a section that have no cards (IKI-10-R2)', () => {
    const sections = resultsOf(cards('good+paid', 'love+good', 'good+paid')).sections;
    const two = sections.find((s) => s.id === 'twoCircles')!;
    expect(two.groups.map((g) => g.region.name)).toEqual(['Passion', 'Profession']);
    expect(two.groups[1]!.cards).toHaveLength(2);
  });

  it('report opposite pairs under Nearly there (IKI-8-R4)', () => {
    const sections = resultsOf(cards('love+paid')).sections;
    expect(sections.map((s) => s.id)).toEqual(['ikigai', 'nearlyThere']);
    expect(sections[1]!.groups[0]!.region.isOppositePair).toBe(true);
  });

  it('list a card in all four circles under Ikigai (IKI-8-R3)', () => {
    const sections = resultsOf([card(ikigai, 'deck', 'Teaching')]).sections;
    expect(sections[0]!.groups[0]!.cards.map((c) => c.text)).toEqual(['Teaching']);
  });
});

describe('results', () => {
  it('cannot be changed', () => {
    const results = resultsOf(cards('love'));
    expect(Object.isFrozen(results)).toBe(true);
    expect(Object.isFrozen(results.sections)).toBe(true);
    expect(Object.isFrozen(results.groups.get('love')!.cards)).toBe(true);
    expect(Object.isFrozen(results.groups.get('love')!.cards[0])).toBe(true);
  });
});
