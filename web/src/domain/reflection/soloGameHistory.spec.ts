// Requirements: IKI-5-R3, IKI-5-R4, IKI-5-R5, IKI-5-R6, IKI-5-R7, IKI-6-R1, IKI-6-R2, IKI-6-R3, IKI-6-R4, IKI-34-R7
import { describe, expect, it } from 'vitest';
import type { DeckItem } from './deckBuilder';
import { SoloGame, type SoloResult } from './soloGame';

const deck: DeckItem[] = [
  { kind: 'deck', text: 'Fixing what is broken' },
  { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' },
  { kind: 'deck', text: 'Making music' },
];
const fresh = () => SoloGame.withDeck('quick', deck);
const done = (result: SoloResult) => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
const refused = (result: SoloResult) => (result.ok ? 'accepted' : result.code);
/** A game with the prompt card on the table. */
const atPrompt = () => done(fresh().discardCurrent());
const reloaded = (game: SoloGame) => SoloGame.restore(JSON.parse(JSON.stringify(game.toSnapshot())))!;

describe('answering a prompt card', () => {
  it('stores a card with the answer as its text and source prompt, and deals the next card (IKI-5-R3)', () => {
    const game = done(atPrompt().answerPrompt('My neighbours', ['needs', 'love']));
    expect(game.position).toBe(2);
    expect(game.cards.map((c) => [c.id, c.text.value, c.source, c.circles.key])).toEqual([[1, 'My neighbours', 'prompt', 'love+needs']]);
  });

  it('cleans the answer: repeated spaces collapsed and the ends trimmed (IKI-5-R7)', () => {
    expect(done(atPrompt().answerPrompt('  growing   veg ', ['love'])).cards[0]!.text.value).toBe('growing veg');
  });

  it('refuses an empty answer, an answer over 80 characters and an answer with no circle (IKI-5-R7)', () => {
    expect(refused(atPrompt().answerPrompt('   ', ['love']))).toBe('TextInvalid');
    expect(refused(atPrompt().answerPrompt('x'.repeat(81), ['love']))).toBe('TextInvalid');
    expect(refused(atPrompt().answerPrompt('x'.repeat(80), ['love']))).toBe('accepted');
    expect(refused(atPrompt().answerPrompt('My neighbours', []))).toBe('CircleInvalid');
  });

  it('is refused when the card on the table is a deck card, and when the deck is finished', () => {
    expect(refused(fresh().answerPrompt('My neighbours', ['love']))).toBe('NotAPromptCard');
    const finished = done(done(atPrompt().discardCurrent()).discardCurrent());
    expect(refused(finished.answerPrompt('My neighbours', ['love']))).toBe('NoCardOnTable');
  });

  it('stores nothing when a prompt card is skipped (IKI-5-R4)', () => {
    const game = done(atPrompt().discardCurrent());
    expect(game.position).toBe(2);
    expect(game.cards).toEqual([]);
  });
});

describe('writing an own card', () => {
  it('stores the card with source own and leaves the deck card on the table (IKI-5-R5, IKI-5-R6)', () => {
    const before = atPrompt();
    const game = done(before.keepOwn('Restoring old bikes', ['good', 'love']));
    expect(game.position).toBe(before.position);
    expect(game.current).toEqual(before.current);
    expect(game.cards.map((c) => [c.text.value, c.source, c.circles.key])).toEqual([['Restoring old bikes', 'own', 'love+good']]);
  });

  it('can be done once the deck is finished', () => {
    const finished = done(done(atPrompt().discardCurrent()).discardCurrent());
    expect(done(finished.keepOwn('Restoring old bikes', ['good'])).cards).toHaveLength(1);
  });

  it('refuses empty text, text over 80 characters and no circle, and changes nothing (IKI-5-R7, IKI-34-R7)', () => {
    const game = fresh();
    expect(refused(game.keepOwn('', ['love']))).toBe('TextInvalid');
    expect(refused(game.keepOwn('x'.repeat(81), ['love']))).toBe('TextInvalid');
    expect(refused(game.keepOwn('Restoring old bikes', []))).toBe('CircleInvalid');
    expect(game.cards).toEqual([]);
  });

  it('gives each card the next number, whatever its source', () => {
    let game = done(fresh().keepCurrent(['love']));
    game = done(game.keepOwn('Restoring old bikes', ['good']));
    game = done(game.answerPrompt('My neighbours', ['needs']));
    expect(game.cards.map((c) => [c.id, c.source])).toEqual([[1, 'deck'], [2, 'own'], [3, 'prompt']]);
  });
});

describe('undo', () => {
  it('cannot be done in a new game (IKI-6-R3)', () => {
    expect(fresh().canUndo).toBe(false);
    expect(refused(fresh().undo())).toBe('NothingToUndo');
  });

  it('removes a card that was just kept and puts its deck card back on the table (IKI-6-R2)', () => {
    const kept = done(fresh().keepCurrent(['love']));
    expect(kept.canUndo).toBe(true);
    const game = done(kept.undo());
    expect(game.cards).toEqual([]);
    expect(game.position).toBe(0);
    expect(game.current).toEqual(deck[0]);
    expect(game.canUndo).toBe(false);
  });

  it('moves the deck back after a discard and after a skip, and removes nothing (IKI-6-R2)', () => {
    const kept = done(fresh().keepCurrent(['love']));
    const game = done(done(kept.discardCurrent()).undo());
    expect(game.position).toBe(1);
    expect(game.cards).toHaveLength(1);
  });

  it('removes a prompt answer and puts the prompt back on the table (IKI-6-R2)', () => {
    const game = done(done(atPrompt().answerPrompt('My neighbours', ['needs'])).undo());
    expect(game.cards).toEqual([]);
    expect(game.current).toEqual(deck[1]);
  });

  it('removes an own card without moving the deck (IKI-6-R2)', () => {
    const before = atPrompt();
    const game = done(done(before.keepOwn('Restoring old bikes', ['good'])).undo());
    expect(game.cards).toEqual([]);
    expect(game.position).toBe(before.position);
  });

  it('steps back through every decision, the latest first (IKI-6-R1)', () => {
    let game = done(fresh().keepCurrent(['love']));
    game = done(game.keepOwn('Restoring old bikes', ['good']));
    game = done(game.answerPrompt('My neighbours', ['needs']));
    game = done(game.discardCurrent());
    expect(game.isDeckFinished).toBe(true);
    game = done(game.undo());
    expect([game.position, game.cards.length]).toEqual([2, 3]);
    game = done(game.undo());
    expect([game.position, game.cards.map((c) => c.source)]).toEqual([1, ['deck', 'own']]);
    game = done(game.undo());
    expect([game.position, game.cards.map((c) => c.source)]).toEqual([1, ['deck']]);
    game = done(game.undo());
    expect([game.position, game.cards.length]).toEqual([0, 0]);
    expect(game.canUndo).toBe(false);
  });

  it('never gives a number that was used before to a later card', () => {
    const game = done(done(done(fresh().keepCurrent(['love'])).undo()).keepCurrent(['paid']));
    expect(game.cards.map((c) => c.id)).toEqual([2]);
  });

  it('still reverses the last action after the game is saved and read back (IKI-6-R1)', () => {
    let game = done(fresh().keepCurrent(['love']));
    game = done(game.keepOwn('Restoring old bikes', ['good']));
    const restored = reloaded(game);
    expect(restored.canUndo).toBe(true);
    const once = done(restored.undo());
    expect(once.cards.map((c) => c.source)).toEqual(['deck']);
    expect(done(once.undo()).position).toBe(0);
  });

  it('reads a game saved before there was a history as a game with nothing to undo', () => {
    const { history: _history, friendQueue: _queue, pending: _pending, ...old } = done(fresh().keepCurrent(['love'])).toSnapshot();
    const restored = SoloGame.restore(old)!;
    expect(restored.cards).toHaveLength(1);
    expect(restored.canUndo).toBe(false);
  });

  it('drops a saved history entry whose card is not in the game', () => {
    const snapshot = done(fresh().keepCurrent(['love'])).toSnapshot();
    const restored = SoloGame.restore({ ...snapshot, history: [{ id: 99, adv: true }, 'nonsense', { id: 1, adv: true }] })!;
    expect(done(restored.undo()).canUndo).toBe(false);
  });
});

describe('finishing early', () => {
  it('keeps the deck position, so the same card is on the table afterwards (IKI-6-R4)', () => {
    const game = done(fresh().keepCurrent(['love']));
    expect(reloaded(game).position).toBe(1);
    expect(reloaded(game).current).toEqual(deck[1]);
  });
});
