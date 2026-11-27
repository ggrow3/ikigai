// Requirements: IKI-5-R3, IKI-5-R6, IKI-6-R1, IKI-6-R2, IKI-7-R1, IKI-7-R3, IKI-7-R6, IKI-7-R8, IKI-7-R9, IKI-4-R6
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { answerPrompt } from './answerPrompt';
import { discardCard } from './discardCard';
import {
  addFriendAnswer, beginFriendAnswers, beginReview, cancelFriendRound, discardReviewedCard, endFriendTurn, keepReviewedCard,
  skipFriendQuestion, startFriendRound,
} from './friendRound';
import { keepCard } from './keepCard';
import { keepOwnCard } from './keepOwnCard';
import { startSoloGame } from './startSoloGame';
import { undoLastCard } from './undoLastCard';

class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}

let repository: MemoryRepository;
const game = () => useSoloStore().game!;

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  providePorts({ soloGames: repository, random: seeded(4) });
  startSoloGame('quick');
});

/** Discards cards until a card of the kind asked for is on the table. */
function until(kind: 'deck' | 'prompt') {
  while (game().current!.kind !== kind) discardCard();
}

describe('answerPrompt', () => {
  it('keeps the answer as a card, deals the next card and saves (IKI-5-R3, IKI-4-R6)', () => {
    until('prompt');
    const position = game().position;
    expect(answerPrompt('  growing   veg ', ['love'])).toBeNull();
    expect(game().position).toBe(position + 1);
    expect(game().cards.map((c) => [c.text.value, c.source])).toEqual([['growing veg', 'prompt']]);
    expect(repository.saved).toBe(game());
  });

  it('names the rule that refused it, and changes and saves nothing', () => {
    until('deck');
    const before = game();
    const saves = repository.saves;
    expect(answerPrompt('growing veg', ['love'])).toBe('NotAPromptCard');
    expect(game()).toBe(before);
    expect(repository.saves).toBe(saves);
  });
});

describe('keepOwnCard', () => {
  it('keeps the card, leaves the deck where it was and saves (IKI-5-R6)', () => {
    const position = game().position;
    expect(keepOwnCard('Restoring old bikes', ['good'])).toBeNull();
    expect(game().position).toBe(position);
    expect(game().cards.map((c) => c.source)).toEqual(['own']);
    expect(repository.saved).toBe(game());
  });

  it('names the rule that refused it', () => {
    expect(keepOwnCard('', ['good'])).toBe('TextInvalid');
    expect(game().cards).toEqual([]);
  });
});

describe('undoLastCard', () => {
  it('reverses the last decision and saves (IKI-6-R1, IKI-6-R2)', () => {
    until('deck');
    const position = game().position;
    keepCard(['love']);
    expect(undoLastCard()).toBeNull();
    expect(game().position).toBe(position);
    expect(game().cards).toEqual([]);
    expect(repository.saved).toBe(game());
  });

  it('is refused when there is nothing to undo, and when no game is on the table', () => {
    expect(undoLastCard()).toBe('NothingToUndo');
    useSoloStore().replace(null);
    expect(undoLastCard()).toBe('NoCardOnTable');
  });
});

describe('the friend round', () => {
  it('queues five questions with the random source it was given, and saves (IKI-7-R1)', () => {
    expect(startFriendRound()).toBeNull();
    expect(game().phase).toBe('handover');
    expect(game().friendQueue).toHaveLength(5);
    expect(repository.saved).toBe(game());
  });

  it('can be cancelled', () => {
    startFriendRound();
    expect(cancelFriendRound()).toBeNull();
    expect(game().phase).toBe('play');
  });

  it('runs from handover to a kept friend card and back to the table, saving every step (IKI-7-R3, IKI-7-R8, IKI-7-R9)', () => {
    const position = game().position;
    startFriendRound();
    beginFriendAnswers();
    expect(addFriendAnswer('Listening')).toBeNull();
    expect(skipFriendQuestion()).toBeNull();
    expect(addFriendAnswer('Fixing my bike')).toBeNull();
    expect(endFriendTurn()).toBeNull();
    expect(game().phase).toBe('handback');
    expect(repository.saved!.pending).toHaveLength(2);
    expect(beginReview()).toBeNull();
    expect(keepReviewedCard(['good'])).toBeNull();
    expect(discardReviewedCard()).toBeNull();
    expect(game().phase).toBe('play');
    expect(game().position).toBe(position);
    expect(game().cards.map((c) => [c.text.value, c.source])).toEqual([['Listening', 'friend']]);
    expect(repository.saved).toBe(game());
  });

  it('goes straight back to play when the friend writes nothing (IKI-7-R6)', () => {
    startFriendRound();
    beginFriendAnswers();
    endFriendTurn();
    expect(game().phase).toBe('play');
  });

  it('names the rule that refused a step out of turn', () => {
    expect(beginReview()).toBe('WrongPhase');
    expect(addFriendAnswer('Listening')).toBe('WrongPhase');
  });
});
