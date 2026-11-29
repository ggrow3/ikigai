// Requirements: IKI-62-R3, IKI-62-R4, IKI-62-R6, IKI-62-R7, IKI-62-R8, IKI-62-R11, IKI-62-R14, IKI-62-R16, IKI-62-R19, IKI-62-R22
import { describe, expect, it } from 'vitest';
import { prompts } from '@/data/prompts';
import { SoloGame, type SoloResult } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import { Voyage, type VoyageResult } from '@/domain/reflection/voyage';
import { still, testDock } from '@/domain/reflection/voyageSupport';
import type { Circle } from '@/domain/shared/circle';
import { providePorts } from '../ports';
import { cardsAboard, questionIdea, sampleVoyages, voyageView } from './voyage';

function ok(result: SoloResult): SoloGame {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.game;
}
const sail = (game: SoloGame, change: (voyage: Voyage) => VoyageResult) => ok(game.sail(change));
const six = testDock.slice(0, 6);
const atDock = (cards: readonly string[]) => cards.reduce((game, card) => sail(game, (voyage) => voyage.takeAboard(card)), SoloGame.withVoyage(Voyage.onDock(testDock)));
const castOff = (cards: readonly string[] = six) => sail(atDock(cards), (voyage) => voyage.castOff(still));
/** Decides every card left at the island: a card goes in when it is one of these. */
function visit(game: SoloGame, goIn: readonly string[]): SoloGame {
  let now = game;
  while (now.voyage!.current) {
    const card = now.voyage!.current.text;
    now = sail(now, (voyage) => voyage.decide(goIn.includes(card)));
  }
  return now;
}

describe('what the screens read of a voyage', () => {
  it('is nothing where there is no voyage', () => {
    expect(voyageView(null)).toBeNull();
    expect(voyageView(SoloGame.start('quick', seeded(1)))).toBeNull();
  });

  it('at the dock: every card of the dock and whether it is aboard, the player’s own cards, and the limits (IKI-62-R4, IKI-62-R7, IKI-62-R8)', () => {
    const game = sail(atDock(six.slice(0, 2)), (voyage) => voyage.writeCard('Restoring old bikes'));
    expect(voyageView(game)).toEqual({
      stage: 'dock',
      cards: testDock.map((text, index) => ({ text, aboard: index < 2 })),
      own: ['Restoring old bikes'],
      aboard: 3, least: 6, most: 12, full: false, canCastOff: false,
    });
    expect(voyageView(atDock(six))).toMatchObject({ aboard: 6, canCastOff: true, full: false });
    expect(voyageView(atDock(testDock.slice(0, 12)))).toMatchObject({ aboard: 12, canCastOff: true, full: true });
  });

  it('at an island: its circle, one card, the place and the number in the circle (IKI-62-R11)', () => {
    const game = sail(sail(castOff(), (voyage) => voyage.decide(true)), (voyage) => voyage.decide(false));
    expect(voyageView(game)).toEqual({
      stage: 'island', island: 1, islands: 4, circle: 'love',
      card: { text: six[2], own: false }, position: 2, total: 6, inCircle: 1, canUndo: true, remark: null, last: false,
    });
  });

  it('at an island: nothing of the circles a card went into before (IKI-62-R14)', () => {
    const second = sail(visit(castOff(), six), (voyage) => voyage.sailOn(still));
    const view = voyageView(second)!;
    expect(view).toMatchObject({ stage: 'island', island: 2, circle: 'good', inCircle: 0, position: 0, canUndo: false });
    expect(Object.keys((view as { card: object }).card)).toEqual(['text', 'own']);
    expect(JSON.stringify(view)).not.toContain('love');
  });

  it('at the end of an island: no card, the remark, and whether it is the last island (IKI-62-R16)', () => {
    const finished = visit(castOff(), six.slice(0, 2));
    expect(voyageView(finished)).toMatchObject({
      stage: 'island', card: null, position: 6, total: 6, inCircle: 2, canUndo: true, last: false,
      remark: { circle: 'love', wentIn: 2, of: 6, first: six[0], thread: null },
    });

    let game = castOff();
    for (let island = 0; island < 3; island++) game = sail(visit(game, []), (voyage) => voyage.sailOn(still));
    game = sail(game, (voyage) => voyage.letGo());
    expect(voyageView(game)).toMatchObject({ stage: 'island', island: 4, circle: 'paid', last: true, remark: null });
  });

  it('with the card that came back: the card and the circles of the three islands visited (IKI-62-R19)', () => {
    let game = castOff();
    for (let island = 0; island < 3; island++) game = sail(visit(game, []), (voyage) => voyage.sailOn(still));
    expect(voyageView(game)).toEqual({ stage: 'return', card: testDock[19], circles: ['love', 'good', 'needs'] });
  });

  it('at the arrival: the kept cards for the diagram, and the logbook (IKI-62-R22)', () => {
    let game = castOff();
    for (let island = 0; island < 3; island++) game = sail(visit(game, six.slice(0, 2)), (voyage) => voyage.sailOn(still));
    game = sail(visit(sail(game, (voyage) => voyage.letGo()), six.slice(0, 2)), (voyage) => voyage.sailOn(still));
    const view = voyageView(game)!;
    expect(view.stage).toBe('arrived');
    if (view.stage !== 'arrived') return;
    expect(view.cards.map((card) => card.region.key)).toEqual(['love+good+needs+paid', 'love+good+needs+paid']);
    expect(view.kept).toBe(2);
    expect(view.logbook.remarks[0]).toEqual({ kind: 'centre', cards: six.slice(0, 2) });
    expect(view.logbook.left).toEqual(testDock.slice(6));
  });
});

describe('the cards aboard, for the start screen (IKI-62-R3)', () => {
  it('are counted while a voyage has not arrived', () => {
    expect(cardsAboard(atDock(six.slice(0, 2)))).toBe(2);
    expect(cardsAboard(visit(castOff(), six))).toBe(6);
  });

  it('are not counted where there is no voyage, or once it has arrived', () => {
    expect(cardsAboard(null)).toBeNull();
    expect(cardsAboard(SoloGame.start('quick', seeded(1)))).toBeNull();
    let game = castOff();
    for (let island = 0; island < 3; island++) game = sail(visit(game, six), (voyage) => voyage.sailOn(still));
    game = sail(visit(sail(game, (voyage) => voyage.letGo()), six), (voyage) => voyage.sailOn(still));
    expect(cardsAboard(game)).toBeNull();
  });
});

describe('a question as an idea for a card (IKI-62-R6)', () => {
  it('is one of the 16 prompts, chosen at random', () => {
    providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(11) });
    const all = (Object.keys(prompts) as Circle[]).flatMap((circle) => prompts[circle]);
    expect(all).toHaveLength(16);
    const ideas = Array.from({ length: 30 }, () => questionIdea());
    for (const idea of ideas) expect(all).toContain(idea);
    expect(new Set(ideas).size).toBeGreaterThan(3);
  });

  it('is another question when one is already shown', () => {
    providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(11) });
    let shown = questionIdea();
    for (let turn = 0; turn < 40; turn++) {
      const next = questionIdea(shown);
      expect(next).not.toBe(shown);
      shown = next;
    }
  });
});

describe('the sample voyages of the gallery (IKI-51-R10)', () => {
  it('show each stage of a voyage', () => {
    const samples = sampleVoyages();
    expect(samples.dockEmpty).toMatchObject({ stage: 'dock', aboard: 0, canCastOff: false });
    expect(samples.dockReady).toMatchObject({ stage: 'dock', canCastOff: true, full: false });
    expect(samples.dockFull).toMatchObject({ stage: 'dock', aboard: 12, full: true });
    expect(samples.islandFirst).toMatchObject({ stage: 'island', island: 1, position: 0 });
    expect(samples.islandLater).toMatchObject({ stage: 'island', island: 3, canUndo: true });
    expect(samples.islandDone.remark).not.toBeNull();
    expect(samples.islandLast).toMatchObject({ stage: 'island', island: 4, last: true, card: null });
    expect(samples.cameBack).toMatchObject({ stage: 'return', circles: ['love', 'good', 'needs'] });
    expect(samples.arrival.stage).toBe('arrived');
    expect(samples.arrival.logbook.remarks.length).toBeGreaterThan(0);
  });
});
