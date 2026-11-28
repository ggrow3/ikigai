// Requirements: IKI-54-R7, IKI-54-R8, IKI-54-R9
import { describe, expect, it } from 'vitest';
import type { DeckItem } from './deckBuilder';
import { cleanSavedGame } from './savedGame';
import { SoloGame, type SoloResult } from './soloGame';
import { seeded } from './testSupport';

const seeds = Array.from({ length: 60 }, (_, i) => i);
const card = (text: string): DeckItem => ({ kind: 'deck', text });
const prompt: DeckItem = { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' };
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};

const deck: DeckItem[] = [card('A'), prompt, card('B'), card('C')];
/** A is discarded, the prompt is skipped, B is kept and C is discarded: the deck is finished. */
const finished = () => {
  let game = SoloGame.withDeck('quick', deck);
  game = ok(game.discardCurrent());
  game = ok(game.discardCurrent());
  game = ok(game.keepCurrent(['love']));
  return ok(game.discardCurrent());
};
const looking = (seed = 1) => ok(finished().dealSecondLook(seeded(seed)));

describe('a second look', () => {
  it('is due when the last card is decided and a deck card was discarded (IKI-54-R7)', () => {
    const game = finished();
    expect(game.isDeckFinished).toBe(true);
    expect(game.secondLookDue).toBe(true);
    expect(game.secondLook).toBeNull();
  });

  it('puts one discarded deck card back on the table, chosen at random (IKI-54-R7)', () => {
    const seen = new Set(seeds.map((seed) => looking(seed).secondLook!.text));
    expect([...seen].sort()).toEqual(['A', 'C']);
    const game = looking();
    expect(game.current).toEqual(game.secondLook);
    expect(game.secondLookDue).toBe(false);
    expect(game.position).toBe(4);
  });

  it('never brings back a skipped prompt or a kept card (IKI-54-R7)', () => {
    for (const seed of seeds) expect(['A', 'C']).toContain(looking(seed).secondLook!.text);
  });

  it('is not due before the deck is finished, so not when the player finishes early (IKI-54-R7)', () => {
    const early = ok(SoloGame.withDeck('quick', deck).discardCurrent());
    expect(early.secondLookDue).toBe(false);
    expect(early.dealSecondLook(seeded(1))).toEqual({ ok: false, code: 'NoSecondLook' });
  });

  it('is not due when no deck card was discarded (IKI-54-R7)', () => {
    let game = SoloGame.withDeck('quick', [card('A'), prompt, card('B')]);
    game = ok(game.keepCurrent(['love']));
    game = ok(game.discardCurrent());
    game = ok(game.keepCurrent(['paid']));
    expect(game.isDeckFinished).toBe(true);
    expect(game.secondLookDue).toBe(false);
    expect(game.dealSecondLook(seeded(1))).toEqual({ ok: false, code: 'NoSecondLook' });
  });

  it('brings back a card lost in a duel when nothing else was discarded (IKI-54-R7)', () => {
    let game = SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A', duel: true }, card('B')]);
    game = ok(ok(game.chooseDuel(1)).keepCurrent(['love']));
    expect(game.secondLookDue).toBe(true);
    for (const seed of seeds) expect(ok(game.dealSecondLook(seeded(seed))).secondLook!.text).toBe('A');
  });

  it('counts both cards of a duel whose chosen card was discarded (IKI-54-R7)', () => {
    let game = SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A', duel: true }, card('B')]);
    game = ok(ok(game.chooseDuel(0)).discardCurrent());
    expect(new Set(seeds.map((seed) => ok(game.dealSecondLook(seeded(seed))).secondLook!.text))).toEqual(new Set(['A', 'B']));
  });

  it('is not thrown off by own cards kept along the way (IKI-5-R6)', () => {
    let game = SoloGame.withDeck('quick', [card('A'), card('B')]);
    game = ok(game.keepOwn('Restoring old bikes', ['good']));
    game = ok(game.keepCurrent(['love']));
    game = ok(game.keepOwn('Baking', ['love']));
    game = ok(game.discardCurrent());
    for (const seed of seeds) expect(ok(game.dealSecondLook(seeded(seed))).secondLook!.text).toBe('B');
  });
});

describe('deciding the second-look card', () => {
  it('keeps it as a deck card in the circles chosen, and the deck is finished (IKI-54-R8)', () => {
    const before = looking();
    const game = ok(before.keepCurrent(['love', 'paid']));
    expect(game.cards.at(-1)!.text.value).toBe(before.secondLook!.text);
    expect(game.cards.at(-1)!.source).toBe('deck');
    expect(game.secondLook).toBeNull();
    expect(game.current).toBeNull();
    expect(game.position).toBe(4);
  });

  it('lets it go when it is discarded (IKI-54-R8)', () => {
    const game = ok(looking().discardCurrent());
    expect(game.cards).toHaveLength(1);
    expect(game.secondLook).toBeNull();
    expect(game.current).toBeNull();
  });

  it('is offered at most once in a game (IKI-54-R9)', () => {
    for (const game of [ok(looking().discardCurrent()), ok(looking().keepCurrent(['love']))]) {
      expect(game.secondLookDue).toBe(false);
      expect(game.dealSecondLook(seeded(2))).toEqual({ ok: false, code: 'NoSecondLook' });
    }
  });

  it('adds the decision to the history: undo puts the same card back (IKI-54-R8)', () => {
    for (const decide of [(g: SoloGame) => g.keepCurrent(['love']), (g: SoloGame) => g.discardCurrent()]) {
      const before = looking(3);
      const undone = ok(ok(decide(before)).undo());
      expect(undone.secondLook).toEqual(before.secondLook);
      expect(undone.cards).toHaveLength(1);
      expect(undone.position).toBe(4);
    }
  });

  it('offers no other card once the undone decision is made again (IKI-54-R9)', () => {
    const again = ok(ok(ok(looking().keepCurrent(['love'])).undo()).discardCurrent());
    expect(again.secondLookDue).toBe(false);
    expect(again.secondLook).toBeNull();
  });

  it('takes the offer away when the card before it is undone', () => {
    const back = ok(looking().undo());
    expect(back.secondLook).toBeNull();
    expect(back.position).toBe(3);
    expect(back.current).toEqual(card('C'));
    expect(back.secondLookDue).toBe(false);
  });

  it('does not take a prompt answer', () => {
    expect(looking().answerPrompt('Neighbours', ['needs'])).toEqual({ ok: false, code: 'NotAPromptCard' });
  });
});

describe('saving a game with a second look', () => {
  it('gives back the same game while the card is on the table and after it is decided (IKI-2-R5)', () => {
    for (const game of [finished(), looking(), ok(looking().keepCurrent(['love'])), ok(looking().discardCurrent())]) {
      const saved = JSON.parse(JSON.stringify(game.toSnapshot())) as unknown;
      expect(SoloGame.restore(saved)!.toSnapshot()).toEqual(game.toSnapshot());
      expect(SoloGame.restore(cleanSavedGame(saved))!.toSnapshot()).toEqual(game.toSnapshot());
    }
  });

  it('remembers after a reload that the second look has been used (IKI-54-R9)', () => {
    const done = ok(looking().discardCurrent());
    const restored = SoloGame.restore(cleanSavedGame(JSON.parse(JSON.stringify(done.toSnapshot()))))!;
    expect(restored.secondLookDue).toBe(false);
  });

  it('drops a second-look card that cannot be right', () => {
    const early = ok(SoloGame.withDeck('quick', deck).discardCurrent());
    for (const look of [0, 1, 99, -1]) {
      const restored = SoloGame.restore({ ...early.toSnapshot(), look })!;
      expect(restored.secondLook).toBeNull();
      expect(restored.current).toEqual(prompt);
    }
  });
});
