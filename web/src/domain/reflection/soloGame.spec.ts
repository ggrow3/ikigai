// Requirements: IKI-2-R4, IKI-2-R5, IKI-3-R4, IKI-3-R5, IKI-3-R6, IKI-4-R3, IKI-4-R4, IKI-4-R5, IKI-34-R4, IKI-34-R7, IKI-34-R16
import { describe, expect, it } from 'vitest';
import type { Circle } from '../shared/circle';
import type { DeckItem } from './deckBuilder';
import { SoloGame } from './soloGame';
import { seeded } from './testSupport';

const deck: DeckItem[] = [
  { kind: 'deck', text: 'Fixing what is broken' },
  { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' },
  { kind: 'deck', text: 'Making music' },
];
const fresh = () => SoloGame.withDeck('quick', deck);
const kept = (game: SoloGame, circles: Circle[]) => {
  const result = game.keepCurrent(circles);
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
/** Keeps the card on the table if it is a deck card, and otherwise skips it. */
const played = (game: SoloGame, circles: Circle[]) => (game.current!.kind === 'deck' ? kept(game, circles) : discarded(game));
const discarded = (game: SoloGame) => {
  const result = game.discardCurrent();
  if (!result.ok) throw new Error(result.code);
  return result.game;
};

describe('a new solo game', () => {
  it('starts on the first card with nothing kept (IKI-2-R4)', () => {
    const game = SoloGame.start('quick', seeded(1));
    expect(game.mode).toBe('quick');
    expect(game.position).toBe(0);
    expect(game.total).toBe(20);
    expect(game.cards).toEqual([]);
    expect(game.current).toEqual(game.deck[0]);
    expect(game.isDeckFinished).toBe(false);
  });

  it('has 45 cards in a Full game (IKI-2-R4)', () => {
    expect(SoloGame.start('full', seeded(1)).total).toBe(45);
  });

  it('has a deck order that is fixed for the rest of the game (IKI-3-R4)', () => {
    const game = SoloGame.start('quick', seeded(5));
    const later = played(played(game, ['love']), ['paid']);
    expect(later.deck).toEqual(game.deck);
    expect(Object.isFrozen(later.deck)).toBe(true);
  });
});

describe('keeping the card on the table', () => {
  it('stores a card with an id, the card text, the source deck and the circles, then deals the next card (IKI-4-R4)', () => {
    const game = kept(fresh(), ['love', 'paid']);
    expect(game.cards).toHaveLength(1);
    expect(game.cards[0]).toMatchObject({ id: 1, source: 'deck' });
    expect(game.cards[0]!.text.value).toBe('Fixing what is broken');
    expect(game.cards[0]!.circles.circles).toEqual(['love', 'paid']);
    expect(game.cards[0]!.region.name).toBe('Loved and paid');
    expect(game.position).toBe(1);
    expect(game.current).toEqual(deck[1]);
  });

  it('stores the circles in the fixed order whatever order they were chosen in (IKI-4-R4)', () => {
    expect(kept(fresh(), ['paid', 'love']).cards[0]!.circles.key).toBe('love+paid');
  });

  it('gives every kept card an id of its own (IKI-4-R4)', () => {
    const game = kept(discarded(kept(fresh(), ['love'])), ['good']);
    expect(game.cards.map((c) => c.id)).toEqual([1, 2]);
  });

  it('is refused with no circle chosen, and the game is unchanged (IKI-4-R3, IKI-34-R7)', () => {
    const game = fresh();
    const result = game.keepCurrent([]);
    expect(result).toEqual({ ok: false, code: 'CircleInvalid' });
    expect(game.position).toBe(0);
    expect(game.cards).toEqual([]);
  });

  it('is refused for something that is not a circle (IKI-34-R7)', () => {
    expect(fresh().keepCurrent(['luck' as Circle])).toEqual({ ok: false, code: 'CircleInvalid' });
  });

  it('is refused for a prompt card, which needs an answer first (IKI-34-R7)', () => {
    const game = discarded(fresh());
    expect(game.current!.kind).toBe('prompt');
    expect(game.keepCurrent(['needs'])).toEqual({ ok: false, code: 'NotADeckCard' });
  });

  it('does not change the game it was called on (IKI-34-R4)', () => {
    const game = fresh();
    kept(game, ['love']);
    expect(game.position).toBe(0);
    expect(game.cards).toEqual([]);
  });
});

describe('discarding the card on the table', () => {
  it('deals the next card without storing anything (IKI-4-R5)', () => {
    const game = discarded(fresh());
    expect(game.cards).toEqual([]);
    expect(game.position).toBe(1);
  });

  it('also skips a prompt card (IKI-3-R6)', () => {
    const game = discarded(discarded(fresh()));
    expect(game.position).toBe(2);
    expect(game.current).toEqual(deck[2]);
  });
});

describe('the end of the deck', () => {
  it('is reached when the last card has been kept or discarded (IKI-3-R6)', () => {
    const game = kept(discarded(discarded(fresh())), ['love', 'good']);
    expect(game.isDeckFinished).toBe(true);
    expect(game.current).toBeNull();
    expect(game.position).toBe(3);
    expect(game.cards).toHaveLength(1);
  });

  it('refuses a keep or a discard, since no card is on the table (IKI-34-R7)', () => {
    const game = discarded(discarded(discarded(fresh())));
    expect(game.keepCurrent(['love'])).toEqual({ ok: false, code: 'NoCardOnTable' });
    expect(game.discardCurrent()).toEqual({ ok: false, code: 'NoCardOnTable' });
    expect(game.position).toBe(3);
  });
});

describe('the count of kept cards in each circle', () => {
  it('counts a card once for every circle it is in (IKI-3-R5)', () => {
    const game = kept(discarded(kept(fresh(), ['love', 'paid'])), ['love']);
    expect(game.keptIn).toEqual({ love: 2, good: 0, needs: 0, paid: 1 });
  });

  it('is zero everywhere in a new game', () => {
    expect(fresh().keptIn).toEqual({ love: 0, good: 0, needs: 0, paid: 0 });
  });
});

describe('saving and restoring', () => {
  it('gives back the same game: mode, deck order, place and kept cards (IKI-2-R5, IKI-3-R4)', () => {
    let game = SoloGame.start('quick', seeded(9));
    for (const circles of [['paid', 'love'], ['good'], ['needs', 'good', 'love']] as Circle[][]) game = played(game, circles);
    expect(game.cards.length).toBeGreaterThan(0);
    const restored = SoloGame.restore(JSON.parse(JSON.stringify(game.toSnapshot())));
    expect(restored).not.toBeNull();
    expect(restored!.toSnapshot()).toEqual(game.toSnapshot());
    expect(restored!.deck).toEqual(game.deck);
    expect(restored!.position).toBe(3);
    expect(restored!.cards.map((c) => [c.id, c.text.value, c.source, c.circles.key])).toEqual(
      game.cards.map((c) => [c.id, c.text.value, c.source, c.circles.key]));
  });

  it('carries on numbering cards after a restore (IKI-4-R4)', () => {
    const game = kept(fresh(), ['love']);
    const restored = SoloGame.restore(game.toSnapshot())!;
    expect(kept(discarded(restored), ['good']).cards.map((c) => c.id)).toEqual([1, 2]);
  });

  it('writes a snapshot in the shape the prototype saved, so that old saves can be read later', () => {
    expect(kept(fresh(), ['paid', 'love']).toSnapshot()).toEqual({
      v: 1, phase: 'play', mode: 'quick', deck, pos: 1, nextId: 2,
      cards: [{ id: 1, text: 'Fixing what is broken', source: 'deck', circles: ['love', 'paid'] }],
      history: [{ id: 1, adv: true }], friendQueue: [], pending: [],
    });
  });

  it.each([
    ['not an object', 'hello'],
    ['null', null],
    ['an unrelated object', { hello: 1 }],
    ['a wrong version', { v: 2, mode: 'quick', deck, pos: 0, cards: [], nextId: 1 }],
    ['an unknown mode', { v: 1, mode: 'huge', deck, pos: 0, cards: [], nextId: 1 }],
    ['an empty deck', { v: 1, mode: 'quick', deck: [], pos: 0, cards: [], nextId: 1 }],
    ['a deck item of no kind', { v: 1, mode: 'quick', deck: [{ kind: 'joker', text: 'x' }], pos: 0, cards: [], nextId: 1 }],
    ['a prompt with no circle', { v: 1, mode: 'quick', deck: [{ kind: 'prompt', text: 'x' }], pos: 0, cards: [], nextId: 1 }],
    ['a place before the start', { v: 1, mode: 'quick', deck, pos: -1, cards: [], nextId: 1 }],
    ['a place past the end', { v: 1, mode: 'quick', deck, pos: 4, cards: [], nextId: 1 }],
    ['a place that is not a whole number', { v: 1, mode: 'quick', deck, pos: 0.5, cards: [], nextId: 1 }],
    ['a card with no circles', { v: 1, mode: 'quick', deck, pos: 1, cards: [{ id: 1, text: 'x', source: 'deck', circles: [] }], nextId: 2 }],
    ['a card with empty text', { v: 1, mode: 'quick', deck, pos: 1, cards: [{ id: 1, text: '  ', source: 'deck', circles: ['love'] }], nextId: 2 }],
    ['a card that is too long', { v: 1, mode: 'quick', deck, pos: 1, cards: [{ id: 1, text: 'a'.repeat(81), source: 'deck', circles: ['love'] }], nextId: 2 }],
    ['a card of unknown source', { v: 1, mode: 'quick', deck, pos: 1, cards: [{ id: 1, text: 'x', source: 'magic', circles: ['love'] }], nextId: 2 }],
    ['two cards with one id', { v: 1, mode: 'quick', deck, pos: 2, cards: [{ id: 1, text: 'x', source: 'deck', circles: ['love'] }, { id: 1, text: 'y', source: 'deck', circles: ['love'] }], nextId: 2 }],
    ['a next id already used', { v: 1, mode: 'quick', deck, pos: 1, cards: [{ id: 3, text: 'x', source: 'deck', circles: ['love'] }], nextId: 3 }],
  ])('refuses %s', (_, snapshot) => {
    expect(SoloGame.restore(snapshot)).toBeNull();
  });
});
