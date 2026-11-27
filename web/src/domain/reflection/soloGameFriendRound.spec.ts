// Requirements: IKI-7-R1, IKI-7-R3, IKI-7-R4, IKI-7-R5, IKI-7-R6, IKI-7-R7, IKI-7-R8, IKI-7-R9, IKI-6-R2, IKI-23-R6
import { describe, expect, it } from 'vitest';
import { friendPrompts } from '@/data/friendPrompts';
import type { DeckItem } from './deckBuilder';
import { SoloGame, type SoloResult } from './soloGame';
import { seeded } from './testSupport';

const deck: DeckItem[] = [
  { kind: 'deck', text: 'Fixing what is broken' },
  { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' },
  { kind: 'deck', text: 'Making music' },
];
const done = (result: SoloResult) => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
const refused = (result: SoloResult) => (result.ok ? 'accepted' : result.code);
const reloaded = (game: SoloGame) => SoloGame.restore(JSON.parse(JSON.stringify(game.toSnapshot())))!;

/** A game with one card kept and the prompt card on the table. */
const playing = () => done(SoloGame.withDeck('quick', deck).keepCurrent(['love']));
const handover = (seed = 7) => done(playing().startFriendRound(seeded(seed)));
const answering = (seed = 7) => done(handover(seed).beginFriendAnswers());
/** The friend answers two questions, skips one and hands back. */
const handedBack = () => {
  let game = answering();
  game = done(game.addFriendAnswer('Listening'));
  game = done(game.skipFriendQuestion());
  game = done(game.addFriendAnswer('  Fixing   my bike '));
  return done(game.endFriendTurn());
};

describe('starting a friend round', () => {
  it('queues 5 of the 6 friend prompts, none twice, and shows the handover (IKI-7-R1)', () => {
    const game = handover();
    expect(game.phase).toBe('handover');
    expect(game.friendQueue).toHaveLength(5);
    expect(new Set(game.friendQueue.map((q) => q.text)).size).toBe(5);
    for (const question of game.friendQueue) expect(friendPrompts).toContainEqual(question);
  });

  it('picks the prompts at random (IKI-7-R1)', () => {
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => handover(seed).friendQueue.map((q) => q.text).join('|')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('goes back to play with nothing queued when it is cancelled (IKI-7-R1)', () => {
    const game = done(handover().cancelFriendRound());
    expect(game.phase).toBe('play');
    expect(game.friendQueue).toEqual([]);
    expect(game.position).toBe(1);
  });

  it('is refused while a friend round is going on', () => {
    expect(refused(handover().startFriendRound(seeded(1)))).toBe('WrongPhase');
    expect(refused(answering().startFriendRound(seeded(1)))).toBe('WrongPhase');
  });
});

describe('the friend answering', () => {
  it('holds an answer as a pending card with the question and its circle, and moves on (IKI-7-R3)', () => {
    const before = answering();
    const question = before.friendQueue[0]!;
    const game = done(before.addFriendAnswer('  Listening   well '));
    expect(game.pending).toEqual([{ circle: question.circle, text: 'Listening well', prompt: question.text }]);
    expect(game.friendQueue).toEqual(before.friendQueue.slice(1));
    expect(game.cards).toHaveLength(1);
  });

  it('refuses an empty answer and one over 80 characters', () => {
    expect(refused(answering().addFriendAnswer('  '))).toBe('TextInvalid');
    expect(refused(answering().addFriendAnswer('x'.repeat(81)))).toBe('TextInvalid');
  });

  it('stores nothing for a question that is skipped (IKI-7-R4)', () => {
    const game = done(answering().skipFriendQuestion());
    expect(game.pending).toEqual([]);
    expect(game.friendQueue).toHaveLength(4);
    expect(game.phase).toBe('friend');
  });

  it('stores nothing for the questions left when the friend finishes early (IKI-7-R4, IKI-7-R5)', () => {
    const game = done(done(answering().addFriendAnswer('Listening')).endFriendTurn());
    expect(game.phase).toBe('handback');
    expect(game.pending).toHaveLength(1);
    expect(game.friendQueue).toEqual([]);
  });

  it('shows the hand-back after the last question when there are answers (IKI-7-R5)', () => {
    let game = answering();
    for (let i = 0; i < 4; i++) game = done(game.skipFriendQuestion());
    game = done(game.addFriendAnswer('Listening'));
    expect(game.phase).toBe('handback');
    expect(game.pending).toHaveLength(1);
  });

  it('goes straight back to play when nothing was written (IKI-7-R6)', () => {
    let game = answering();
    for (let i = 0; i < 5; i++) game = done(game.skipFriendQuestion());
    expect(game.phase).toBe('play');
    expect(done(answering().endFriendTurn()).phase).toBe('play');
  });

  it('counts two answers and one skip as two cards (IKI-7-R3, IKI-7-R5)', () => {
    expect(handedBack().pending.map((p) => p.text)).toEqual(['Listening', 'Fixing my bike']);
  });
});

describe('reviewing the friend’s cards', () => {
  it('shows each pending card in turn with its question and circle (IKI-7-R7)', () => {
    const game = done(handedBack().beginReview());
    expect(game.phase).toBe('review');
    expect(game.pending[0]!.text).toBe('Listening');
    expect(friendPrompts).toContainEqual({ circle: game.pending[0]!.circle, text: game.pending[0]!.prompt });
  });

  it('stores a kept card with source friend and the circles the player chose (IKI-7-R8)', () => {
    const game = done(done(handedBack().beginReview()).keepReviewed(['paid', 'good']));
    expect(game.cards.map((c) => [c.id, c.text.value, c.source, c.circles.key])).toEqual(
      [[1, 'Fixing what is broken', 'deck', 'love'], [2, 'Listening', 'friend', 'good+paid']]);
    expect(game.phase).toBe('review');
    expect(game.pending.map((p) => p.text)).toEqual(['Fixing my bike']);
  });

  it('refuses to keep a card with no circle', () => {
    expect(refused(done(handedBack().beginReview()).keepReviewed([]))).toBe('CircleInvalid');
  });

  it('returns to the card that was on the table after the last one is kept or discarded (IKI-7-R9)', () => {
    const review = done(handedBack().beginReview());
    const game = done(done(review.discardReviewed()).keepReviewed(['good']));
    expect(game.phase).toBe('play');
    expect(game.pending).toEqual([]);
    expect(game.position).toBe(1);
    expect(game.current).toEqual(deck[1]);
    expect(game.cards.map((c) => c.source)).toEqual(['deck', 'friend']);
    expect(done(done(review.discardReviewed()).discardReviewed()).phase).toBe('play');
  });

  it('keeps friend cards out of the undo history (IKI-6-R2)', () => {
    const review = done(handedBack().beginReview());
    const game = done(done(done(review.keepReviewed(['good'])).discardReviewed()).undo());
    expect(game.cards.map((c) => c.source)).toEqual(['friend']);
    expect(game.position).toBe(0);
    expect(game.canUndo).toBe(false);
  });

  it('can be run more than once in a game', () => {
    const after = done(done(done(handedBack().beginReview()).keepReviewed(['good'])).discardReviewed());
    expect(done(after.startFriendRound(seeded(3))).friendQueue).toHaveLength(5);
  });
});

describe('the phases', () => {
  it('refuse a step that belongs to another phase, and change nothing', () => {
    expect(refused(playing().beginFriendAnswers())).toBe('WrongPhase');
    expect(refused(playing().addFriendAnswer('Listening'))).toBe('WrongPhase');
    expect(refused(playing().keepReviewed(['love']))).toBe('WrongPhase');
    expect(refused(handover().beginReview())).toBe('WrongPhase');
    expect(refused(answering().cancelFriendRound())).toBe('WrongPhase');
    expect(refused(answering().keepCurrent(['love']))).toBe('WrongPhase');
    expect(refused(answering().discardCurrent())).toBe('WrongPhase');
    expect(refused(answering().keepOwn('Mine', ['love']))).toBe('WrongPhase');
    expect(refused(handedBack().undo())).toBe('WrongPhase');
  });

  it.each([
    ['handover', () => handover()],
    ['friend', () => done(answering().addFriendAnswer('Listening'))],
    ['handback', () => handedBack()],
    ['review', () => done(handedBack().beginReview())],
  ])('come back as they were after a reload during %s', (phase, make) => {
    const game = make();
    const restored = reloaded(game);
    expect(restored.phase).toBe(phase);
    expect(restored.friendQueue).toEqual(game.friendQueue);
    expect(restored.pending).toEqual(game.pending);
    expect(restored.toSnapshot()).toEqual(game.toSnapshot());
  });

  it('read a saved phase that cannot be right as the nearest one that can', () => {
    const base = playing().toSnapshot();
    expect(SoloGame.restore({ ...base, phase: 'friend', friendQueue: [], pending: [] })!.phase).toBe('play');
    expect(SoloGame.restore({ ...base, phase: 'friend', friendQueue: [], pending: [{ circle: 'good', text: 'Listening', prompt: 'Q?' }] })!.phase).toBe('handback');
    expect(SoloGame.restore({ ...base, phase: 'review', pending: [] })!.phase).toBe('play');
    expect(SoloGame.restore({ ...base, phase: 'handover', friendQueue: [] })!.phase).toBe('play');
    expect(SoloGame.restore({ ...base, phase: 'results' })!.phase).toBe('play');
    expect(SoloGame.restore({ ...base, phase: 'review', pending: [{ circle: 'bogus', text: 'x', prompt: 'Q?' }, { circle: 'good', text: '', prompt: 'Q?' }] })!.phase).toBe('play');
  });
});

describe('cards from a multiplayer match', () => {
  it('are added as cards from a friend, outside the undo history (IKI-23-R6)', () => {
    const game = done(playing().addFriendCards([{ text: ' Fixing   wifi ', circles: ['needs', 'good'] }, { text: 'Napping', circles: ['love'] }]));
    expect(game.cards.map((c) => [c.id, c.text.value, c.source, c.circles.key])).toEqual(
      [[1, 'Fixing what is broken', 'deck', 'love'], [2, 'Fixing wifi', 'friend', 'good+needs'], [3, 'Napping', 'friend', 'love']]);
    expect(game.position).toBe(1);
    expect(done(game.undo()).cards.map((c) => c.source)).toEqual(['friend', 'friend']);
  });

  it('are all refused if one has no text or no circle, and nothing changes', () => {
    expect(refused(playing().addFriendCards([{ text: 'Napping', circles: ['love'] }, { text: '', circles: ['love'] }]))).toBe('TextInvalid');
    expect(refused(playing().addFriendCards([{ text: 'Napping', circles: [] }]))).toBe('CircleInvalid');
  });

  it('can be added during a friend round, which goes on as it was', () => {
    const game = done(answering().addFriendCards([{ text: 'Napping', circles: ['love'] }]));
    expect([game.phase, game.friendQueue.length, game.cards.length]).toEqual(['friend', 5, 2]);
  });
});
