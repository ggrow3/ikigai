// Requirements: IKI-54-R1, IKI-54-R2, IKI-54-R3, IKI-54-R4, IKI-54-R5, IKI-54-R6
import { describe, expect, it } from 'vitest';
import { buildDeck, duelPairs, markDuels, type DeckItem } from './deckBuilder';
import { cleanSavedGame } from './savedGame';
import { SoloGame, type SoloResult } from './soloGame';
import { seeded } from './testSupport';

const seeds = Array.from({ length: 150 }, (_, i) => i);
const card = (text: string): DeckItem => ({ kind: 'deck', text });
const prompt: DeckItem = { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' };
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
/** The places of the cards that open a duel. */
const duelsOf = (deck: readonly DeckItem[]) => deck.flatMap((item, i) => (item.kind === 'deck' && item.duel ? [i] : []));

// A duel of A and B at "Card 5 of 20" would be places 4 and 5. Here it is the first two cards.
const deck: DeckItem[] = [{ kind: 'deck', text: 'A', duel: true }, card('B'), prompt, card('C')];
const fresh = () => SoloGame.withDeck('quick', deck);

describe('marking duels when a deck is built', () => {
  it('asks for 2 pairs in a Quick game and 4 in a Full game (IKI-54-R1)', () => {
    expect(duelPairs).toEqual({ quick: 2, full: 4 });
  });

  it.each([['quick', 2], ['full', 4]] as const)('marks the pairs of a %s game: neighbouring deck cards, no card in two pairs (IKI-54-R1)', (mode, pairs) => {
    for (const seed of seeds) {
      const built = buildDeck(mode, seeded(seed));
      const starts = duelsOf(built);
      expect(starts).toHaveLength(pairs);
      for (const start of starts) {
        expect(built[start]!.kind).toBe('deck');
        expect(built[start + 1]!.kind).toBe('deck');
        expect(starts).not.toContain(start + 1);
      }
      expect(built.filter((item) => item.kind === 'prompt' && 'duel' in item)).toEqual([]);
    }
  });

  it('chooses the pairs at random (IKI-54-R1)', () => {
    const places = new Set(seeds.map((seed) => duelsOf(buildDeck('quick', seeded(seed))).join(',')));
    expect(places.size).toBeGreaterThan(20);
  });

  it('does not change which cards are dealt or their order (IKI-3-R4)', () => {
    const plain = (items: readonly DeckItem[]) => items.map((item) => item.text);
    expect(plain(markDuels(deck.map((item) => card(item.text)), 1, seeded(1)))).toEqual(plain(deck));
  });

  it('marks as many pairs as there are when the deck has too few (IKI-54-R2)', () => {
    for (const seed of seeds) {
      expect(duelsOf(markDuels([card('A'), card('B'), prompt, card('C'), prompt], 2, seeded(seed)))).toEqual([0]);
      expect(duelsOf(markDuels([card('A'), prompt, card('B'), prompt], 2, seeded(seed)))).toEqual([]);
    }
  });

  it('finds every pair it was asked for when the deck has them (IKI-54-R1)', () => {
    // Four neighbours hold two pairs only if the middle two are not taken as one.
    for (const seed of seeds) expect(duelsOf(markDuels([card('A'), card('B'), card('C'), card('D')], 2, seeded(seed)))).toEqual([0, 2]);
  });

  it('gives a deck that cannot be changed (IKI-3-R4)', () => {
    const marked = markDuels([card('A'), card('B')], 1, seeded(1));
    expect(Object.isFrozen(marked)).toBe(true);
    expect(Object.isFrozen(marked[0])).toBe(true);
  });
});

describe('a duel on the table', () => {
  it('is the two cards of the pair (IKI-54-R3)', () => {
    expect(fresh().duel?.map((item) => item.text)).toEqual(['A', 'B']);
  });

  it('is not there for a card that is not marked, or for a prompt', () => {
    expect(SoloGame.withDeck('quick', [card('A'), card('B')]).duel).toBeNull();
    const pastTheDuel = ok(ok(fresh().chooseDuel(0)).discardCurrent());
    expect(pastTheDuel.current).toEqual(prompt);
    expect(pastTheDuel.duel).toBeNull();
  });

  it('is not there when the marked card is the last, or is followed by a prompt', () => {
    expect(SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A', duel: true }]).duel).toBeNull();
    expect(SoloGame.withDeck('quick', [{ kind: 'deck', text: 'A', duel: true }, prompt]).duel).toBeNull();
  });

  it('puts the chosen card on the table to be sorted, and the duel is over (IKI-54-R4)', () => {
    const chosen = ok(fresh().chooseDuel(1));
    expect(chosen.current).toEqual(card('B'));
    expect(chosen.duel).toBeNull();
    expect(chosen.position).toBe(0);
    expect(chosen.cards).toEqual([]);
  });

  it('discards the other card: keeping the chosen one moves past both (IKI-54-R4, IKI-54-R5)', () => {
    const game = ok(ok(fresh().chooseDuel(1)).keepCurrent(['love']));
    expect(game.cards.map((c) => c.text.value)).toEqual(['B']);
    expect(game.position).toBe(2);
    expect(game.current).toEqual(prompt);
  });

  it('lets the chosen card be discarded too, and still moves past both (IKI-54-R4, IKI-54-R5)', () => {
    const game = ok(ok(fresh().chooseDuel(0)).discardCurrent());
    expect(game.cards).toEqual([]);
    expect(game.position).toBe(2);
  });

  it('refuses a choice when no duel is on the table, and a choice that is not one of the two', () => {
    expect(SoloGame.withDeck('quick', [card('A'), card('B')]).chooseDuel(0)).toEqual({ ok: false, code: 'NoDuelOnTable' });
    expect(ok(fresh().chooseDuel(0)).chooseDuel(1)).toEqual({ ok: false, code: 'NoDuelOnTable' });
    expect(fresh().chooseDuel(2 as 0)).toEqual({ ok: false, code: 'NoDuelOnTable' });
  });

  it('leaves the card on the table alone when an own card is kept after the choice (IKI-5-R6)', () => {
    const game = ok(ok(fresh().chooseDuel(1)).keepOwn('Restoring old bikes', ['good']));
    expect(game.current).toEqual(card('B'));
    expect(ok(game.keepCurrent(['love'])).position).toBe(2);
  });

  it('acts on the first card alone when it is kept or discarded with no choice made, as before duels existed (IKI-4-R4, IKI-4-R5)', () => {
    const keptFirst = ok(fresh().keepCurrent(['love']));
    expect(keptFirst.cards.map((c) => c.text.value)).toEqual(['A']);
    expect(keptFirst.position).toBe(1);
    expect(keptFirst.current).toEqual(card('B'));
    expect(keptFirst.duel).toBeNull();
    expect(ok(fresh().discardCurrent()).position).toBe(1);
  });
});

describe('undoing a duel', () => {
  it('puts the chosen card back on the table, and then both cards back as a duel (IKI-54-R6)', () => {
    const kept = ok(ok(fresh().chooseDuel(1)).keepCurrent(['love']));
    const once = ok(kept.undo());
    expect(once.cards).toEqual([]);
    expect(once.position).toBe(0);
    expect(once.current).toEqual(card('B'));
    expect(once.duel).toBeNull();
    const twice = ok(once.undo());
    expect(twice.duel?.map((item) => item.text)).toEqual(['A', 'B']);
    expect(twice.canUndo).toBe(false);
  });

  it('puts both cards back after the chosen card was discarded (IKI-54-R6)', () => {
    const game = ok(ok(ok(ok(fresh().chooseDuel(0)).discardCurrent()).undo()).undo());
    expect(game.duel?.map((item) => item.text)).toEqual(['A', 'B']);
    expect(game.position).toBe(0);
  });

  it('lets the other card be chosen after the undo', () => {
    const again = ok(ok(ok(fresh().chooseDuel(1)).undo()).chooseDuel(0));
    expect(again.current).toEqual(deck[0]);
  });
});

describe('saving a game with duels', () => {
  it('gives back the same game in the middle of a duel (IKI-2-R5)', () => {
    for (const game of [fresh(), ok(fresh().chooseDuel(1)), ok(ok(fresh().chooseDuel(1)).keepCurrent(['paid']))]) {
      const saved = JSON.parse(JSON.stringify(game.toSnapshot())) as unknown;
      expect(SoloGame.restore(saved)!.toSnapshot()).toEqual(game.toSnapshot());
      expect(SoloGame.restore(cleanSavedGame(saved))!.toSnapshot()).toEqual(game.toSnapshot());
    }
  });

  it('can still be undone after a reload (IKI-6-R1, IKI-54-R6)', () => {
    const kept = ok(ok(fresh().chooseDuel(1)).keepCurrent(['love']));
    const restored = SoloGame.restore(cleanSavedGame(JSON.parse(JSON.stringify(kept.toSnapshot()))))!;
    expect(ok(ok(restored.undo()).undo()).duel?.map((item) => item.text)).toEqual(['A', 'B']);
  });

  it('plays a game saved before duels existed with no duel', () => {
    const old = { v: 1, phase: 'play', mode: 'quick', deck: [card('A'), card('B')], pos: 0, cards: [], history: [], friendQueue: [], pending: [], nextId: 1 };
    const restored = SoloGame.restore(cleanSavedGame(old))!;
    expect(restored.duel).toBeNull();
    expect(restored.toSnapshot()).toEqual(old);
  });

  it('drops a choice that cannot be right', () => {
    const saved = { ...SoloGame.withDeck('quick', [card('A'), card('B')]).toSnapshot(), pick: 1 };
    const restored = SoloGame.restore(saved)!;
    expect(restored.current).toEqual(card('A'));
    expect(ok(restored.discardCurrent()).position).toBe(1);
  });
});
