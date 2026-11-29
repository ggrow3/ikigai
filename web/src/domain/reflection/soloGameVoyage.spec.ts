// @vitest-environment node
// Requirements: IKI-62-R2, IKI-62-R21, IKI-62-R23, IKI-62-R29, IKI-62-R30, IKI-62-R32, IKI-62-R33
import { describe, expect, it } from 'vitest';
import type { Circle } from '../shared/circle';
import { SoloGame, type SoloResult } from './soloGame';
import { seeded } from './testSupport';
import { Voyage } from './voyage';
import { still, testDock } from './voyageSupport';

function ok(result: SoloResult): SoloGame {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.game;
}

type Answers = Record<string, Circle[]>;

/** A game on a voyage from the test dock, with these cards taken aboard. A card that is not on the dock is written. */
function atDock(cards: readonly string[]): SoloGame {
  return cards.reduce(
    (game, card) => ok(game.sail((voyage) => (testDock.includes(card) ? voyage.takeAboard(card) : voyage.writeCard(card)))),
    SoloGame.withVoyage(Voyage.onDock(testDock)),
  );
}

/** Decides every card at the island being visited from the answers. */
function visit(game: SoloGame, answers: Answers): SoloGame {
  let now = game;
  while (now.voyage!.current) {
    const card = now.voyage!.current;
    now = ok(now.sail((voyage) => voyage.decide((answers[card.text] ?? []).includes(voyage.circle))));
  }
  return now;
}

/** A whole voyage with these answers, in an order that never changes. The card that came back is let go. */
function sailed(answers: Answers): SoloGame {
  let game = ok(atDock(Object.keys(answers)).sail((voyage) => voyage.castOff(still)));
  for (let island = 0; island < 3; island++) game = ok(visit(game, answers).sail((voyage) => voyage.sailOn(still)));
  game = ok(game.sail((voyage) => voyage.letGo()));
  return ok(visit(game, answers).sail((voyage) => voyage.sailOn(still)));
}

const every: Circle[] = ['love', 'good', 'needs', 'paid'];
const answers: Answers = {
  'Making music': every,
  'Telling stories': ['love', 'paid'],
  'Leading a team': [],
  'Fixing what is broken': ['good'],
  'Working with numbers': ['good', 'needs', 'paid'],
  'Restoring old bikes': ['love', 'good'],
};

describe('a solo game on a voyage', () => {
  it('starts at the dock, with the 20 cards of the dock as its deck and nothing kept (IKI-62-R2)', () => {
    const game = SoloGame.startVoyage(seeded(3));
    expect(game.mode).toBe('voyage');
    expect(game.voyage!.stage).toBe('dock');
    expect(game.deck).toHaveLength(20);
    expect(game.deck.map((item) => [item.kind, item.text])).toEqual(game.voyage!.dock.map((text) => ['deck', text]));
    expect(game.cards).toEqual([]);
    expect(game.phase).toBe('play');
  });

  it('is not what a Quick or a Full game is', () => {
    expect(SoloGame.start('quick', seeded(1)).voyage).toBeNull();
    expect(SoloGame.start('quick', seeded(1)).sail((voyage) => voyage.castOff(still))).toEqual({ ok: false, code: 'NotOnVoyage' });
  });

  it('changes as its voyage changes, and refuses what the voyage refuses', () => {
    const game = SoloGame.withVoyage(Voyage.onDock(testDock));
    expect(ok(game.sail((voyage) => voyage.takeAboard('Making music'))).voyage!.aboard).toHaveLength(1);
    expect(game.sail((voyage) => voyage.takeAboard('Juggling'))).toEqual({ ok: false, code: 'NotOnDock' });
    // The game it was asked of is not changed.
    expect(game.voyage!.aboard).toEqual([]);
  });

  it('has no table: no card is kept, discarded, written or undone as in Classic sort, and no friend is asked (IKI-62-R33)', () => {
    const game = ok(atDock(Object.keys(answers)).sail((voyage) => voyage.castOff(still)));
    const refused = { ok: false, code: 'WrongPhase' };
    expect(game.keepCurrent(['love'])).toEqual(refused);
    expect(game.discardCurrent()).toEqual(refused);
    expect(game.keepOwn('Juggling', ['love'])).toEqual(refused);
    expect(game.answerPrompt('Juggling', ['love'])).toEqual(refused);
    expect(game.chooseDuel(0)).toEqual(refused);
    expect(game.undo()).toEqual(refused);
    expect(game.startFriendRound(seeded(1))).toEqual(refused);
    expect(game.current).toBeNull();
    expect(game.duel).toBeNull();
    expect(game.secondLookDue).toBe(false);
    expect(game.canUndo).toBe(false);
  });

  it('has no kept card until it arrives', () => {
    let game = ok(atDock(Object.keys(answers)).sail((voyage) => voyage.castOff(still)));
    game = visit(game, answers);
    expect(game.cards).toEqual([]);
  });

  it('makes each card aboard that is in a circle a kept card when it arrives (IKI-62-R21)', () => {
    const game = sailed(answers);
    expect(game.voyage!.stage).toBe('arrived');
    expect(game.cards.map((card) => [card.text.value, card.source, [...card.circles.circles], card.region.key])).toEqual([
      ['Making music', 'deck', every, 'love+good+needs+paid'],
      ['Telling stories', 'deck', ['love', 'paid'], 'love+paid'],
      ['Fixing what is broken', 'deck', ['good'], 'good'],
      ['Working with numbers', 'deck', ['good', 'needs', 'paid'], 'good+needs+paid'],
      ['Restoring old bikes', 'own', ['love', 'good'], 'love+good'],
    ]);
    expect(game.cards.map((card) => card.id)).toEqual([1, 2, 3, 4, 5]);
    // The card that went into no circle is still aboard, for the logbook.
    expect(game.voyage!.aboard.map((card) => card.text)).toContain('Leading a team');
  });

  it('keeps the cards a friend gave on the way, and numbers the cards of the voyage after them', () => {
    let game = ok(atDock(Object.keys(answers)).sail((voyage) => voyage.castOff(still)));
    game = ok(game.addFriendCards([{ text: 'Fixing my bike', circles: ['good'] }]));
    for (let island = 0; island < 3; island++) game = ok(visit(game, answers).sail((voyage) => voyage.sailOn(still)));
    game = ok(visit(ok(game.sail((voyage) => voyage.letGo())), answers).sail((voyage) => voyage.sailOn(still)));
    expect(game.cards.map((card) => [card.id, card.text.value, card.source])).toEqual([
      [1, 'Fixing my bike', 'friend'], [2, 'Making music', 'deck'], [3, 'Telling stories', 'deck'], [4, 'Fixing what is broken', 'deck'],
      [5, 'Working with numbers', 'deck'], [6, 'Restoring old bikes', 'own'],
    ]);
  });

  it('asks for the final cut when more than 3 cards arrive in all four circles (IKI-62-R23)', () => {
    const four = Object.fromEntries(testDock.slice(0, 6).map((card, index) => [card, index < 4 ? every : (['love'] as Circle[])]));
    const game = sailed(four);
    expect(game.needsFinalCut).toBe(true);
    expect(game.finalCutCards).toHaveLength(4);
    expect(sailed(answers).needsFinalCut).toBe(false);
  });

  it('adds its cards once: a change after the arrival is refused', () => {
    const game = sailed(answers);
    expect(game.sail((voyage) => voyage.sailOn(still))).toEqual({ ok: false, code: 'WrongStage' });
    expect(game.cards).toHaveLength(5);
  });
});

describe('a saved game on a voyage', () => {
  const stages: [string, () => SoloGame][] = [
    ['at the dock', () => atDock(['Making music', 'Restoring old bikes'])],
    ['at an island', () => visit(ok(atDock(Object.keys(answers)).sail((voyage) => voyage.castOff(still))), answers)],
    ['with the card that came back', () => {
      let game = ok(atDock(Object.keys(answers)).sail((voyage) => voyage.castOff(still)));
      for (let island = 0; island < 3; island++) game = ok(visit(game, answers).sail((voyage) => voyage.sailOn(still)));
      return game;
    }],
    ['arrived', () => sailed(answers)],
  ];

  it.each(stages)('is read back as it was: %s (IKI-62-R29, IKI-62-R30)', (_, make) => {
    const game = make();
    const saved = JSON.parse(JSON.stringify(game.toSnapshot())) as unknown;
    const restored = SoloGame.restore(saved)!;
    expect(restored.toSnapshot()).toEqual(game.toSnapshot());
    expect(restored.voyage!.aboard).toEqual(game.voyage!.aboard);
    expect(restored.cards.map((card) => card.text.value)).toEqual(game.cards.map((card) => card.text.value));
  });

  it('carries the mode voyage, the dock as its deck, and the voyage (IKI-62-R30)', () => {
    const saved = atDock(['Making music']).toSnapshot();
    expect(saved.mode).toBe('voyage');
    expect(saved.deck).toEqual(testDock.map((text) => ({ kind: 'deck', text })));
    expect(saved.voyage).toEqual({ stage: 'dock', island: 0, at: 0, aboard: [{ text: 'Making music', circles: [] }] });
    expect([saved.pos, saved.history, saved.friendQueue, saved.pending]).toEqual([0, [], [], []]);
  });

  it('is not a saved game without its voyage (IKI-62-R32)', () => {
    const saved = atDock(['Making music']).toSnapshot();
    expect(SoloGame.restore({ ...saved, voyage: undefined })).toBeNull();
    expect(SoloGame.restore({ ...saved, voyage: 'somewhere' })).toBeNull();
  });

  it('leaves a voyage out of a game of another mode', () => {
    const classic = SoloGame.start('quick', seeded(2)).toSnapshot();
    expect('voyage' in classic).toBe(false);
    const restored = SoloGame.restore({ ...classic, voyage: atDock(['Making music']).toSnapshot().voyage })!;
    expect(restored.voyage).toBeNull();
    expect(restored.mode).toBe('quick');
  });

  it('has no duel or second look to bring back (IKI-62-R33)', () => {
    const saved = { ...atDock(['Making music']).toSnapshot(), pick: 1, look: 0, lookDone: true, phase: 'review', history: [{ id: null, adv: true }] };
    const restored = SoloGame.restore(saved)!;
    expect(restored.phase).toBe('play');
    expect(restored.duel).toBeNull();
    expect(restored.secondLook).toBeNull();
    expect(restored.canUndo).toBe(false);
  });
});
