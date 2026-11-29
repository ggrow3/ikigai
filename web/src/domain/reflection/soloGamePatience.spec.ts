// Requirements: IKI-58-R2, IKI-58-R3, IKI-58-R4, IKI-58-R5, IKI-58-R6, IKI-58-R7, IKI-58-R8, IKI-58-R9, IKI-58-R10, IKI-58-R11, IKI-58-R12,
// IKI-58-R13, IKI-58-R14, IKI-58-R15, IKI-58-R19, IKI-58-R20
import { describe, expect, it } from 'vitest';
import { deckCards } from '@/data/deck';
import type { Circle } from '../shared/circle';
import { cleanSavedGame } from './savedGame';
import { patienceRules, SoloGame, type SoloResult } from './soloGame';
import { seeded } from './testSupport';

const all: Circle[] = ['love', 'good', 'needs', 'paid'];
const texts = Array.from({ length: 20 }, (_, i) => `Card ${i}`);
const fresh = () => SoloGame.patienceWith(texts);
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.game;
};
const code = (result: SoloResult) => (result.ok ? null : result.code);
/** The places of the free cards, column by column. */
const free = (game: SoloGame) => game.patience!.columns.map((column) => column.find((card) => card.free)?.place ?? null);
/** Takes the free card of a column and keeps it in the circles given. */
const keep = (game: SoloGame, column: number, circles: Circle[]) => ok(ok(game.takeCard(free(game)[column]!)).keepCurrent(circles));
const discard = (game: SoloGame, column: number) => ok(ok(game.takeCard(free(game)[column]!)).discardCurrent());
/** The five keeps that put a card in each named region, one after another from the columns in turn. */
const outIn5: Circle[][] = [['love', 'good'], ['love', 'needs'], ['good', 'paid'], ['needs', 'paid'], all];

describe('the numbers of Patience', () => {
  it('are 20 cards in 4 columns of 5, 6 places in a circle and 3 discards (IKI-58-R2, IKI-58-R7, IKI-58-R9)', () => {
    expect(patienceRules).toEqual({ cards: 20, columns: 4, perColumn: 5, places: 6, discards: 3 });
  });
});

describe('a new Patience game', () => {
  it('lays 20 different deck cards and no prompt in 4 columns of 5 (IKI-58-R2)', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const game = SoloGame.startPatience(seeded(seed));
      expect(game.mode).toBe('patience');
      expect(game.deck).toHaveLength(20);
      expect(new Set(game.deck.map((item) => item.text)).size).toBe(20);
      for (const item of game.deck) {
        expect(item.kind).toBe('deck');
        expect(deckCards).toContain(item.text);
      }
      expect(game.deck.some((item) => item.kind === 'deck' && item.duel)).toBe(false);
      expect(game.patience!.columns.map((column) => column.length)).toEqual([5, 5, 5, 5]);
    }
    expect(SoloGame.startPatience(seeded(1)).deck).not.toEqual(SoloGame.startPatience(seeded(2)).deck);
  });

  it('shows every card and marks the bottom card of each column as free (IKI-58-R3)', () => {
    const view = fresh().patience!;
    expect(view.columns.flat().map((card) => card.text)).toEqual(texts);
    expect(view.columns[1]!.map((card) => card.place)).toEqual([5, 6, 7, 8, 9]);
    expect(view.columns.flat().filter((card) => card.free).map((card) => card.place)).toEqual([4, 9, 14, 19]);
  });

  it('starts with every place and every discard, no turn, no card on the table and no region filled (IKI-58-R11)', () => {
    const view = fresh().patience!;
    expect(view.placesLeft).toEqual({ love: 6, good: 6, needs: 6, paid: 6 });
    expect(view.discardsLeft).toBe(3);
    expect(view.turns).toBe(0);
    expect(view.table).toBeNull();
    expect(view.regions.map((region) => [region.name, region.filled])).toEqual(
      [['Passion', false], ['Mission', false], ['Profession', false], ['Vocation', false], ['Ikigai', false]]);
    expect(view.outcome).toBeNull();
    expect(fresh().current).toBeNull();
  });

  it('is not a Quick or a Full game: those have no Patience view', () => {
    expect(SoloGame.start('quick', seeded(1)).patience).toBeNull();
    expect(code(SoloGame.start('quick', seeded(1)).takeCard(0))).toBe('NotPatience');
  });
});

describe('taking a card', () => {
  it('puts a free card on the table (IKI-58-R4)', () => {
    const game = ok(fresh().takeCard(9));
    expect(game.patience!.table).toBe(9);
    expect(game.current).toEqual({ kind: 'deck', text: 'Card 9' });
    expect(game.patience!.turns).toBe(0);
  });

  it('refuses a card that is not free and changes nothing (IKI-58-R6)', () => {
    const game = fresh();
    expect(code(game.takeCard(7))).toBe('NotFree');
    expect(code(game.takeCard(20))).toBe('NotFree');
    expect(code(game.takeCard(-1))).toBe('NotFree');
    expect(code(game.takeCard(1.5))).toBe('NotFree');
  });

  it('puts the card back in its column and counts no turn (IKI-58-R5)', () => {
    const before = fresh();
    const back = ok(ok(before.takeCard(4)).putBack());
    expect(back.patience).toEqual(before.patience);
    expect(code(before.putBack())).toBe('NoCardOnTable');
  });

  it('swaps the card on the table when another free card is taken', () => {
    const game = ok(ok(fresh().takeCard(4)).takeCard(19));
    expect(game.patience!.table).toBe(19);
    expect(free(game)).toEqual([4, 9, 14, 19]);
  });
});

describe('keeping and discarding', () => {
  it('uses one place in each circle of a kept card, counts a turn and frees the card above (IKI-58-R7, IKI-58-R12)', () => {
    const game = keep(fresh(), 0, ['love', 'good']);
    const view = game.patience!;
    expect(view.placesLeft).toEqual({ love: 5, good: 5, needs: 6, paid: 6 });
    expect(view.turns).toBe(1);
    expect(view.table).toBeNull();
    expect(view.columns[0]!.map((card) => card.place)).toEqual([0, 1, 2, 3]);
    expect(free(game)).toEqual([3, 9, 14, 19]);
    expect(game.cards.map((card) => [card.text.value, card.source, card.circles.circles])).toEqual([['Card 4', 'deck', ['love', 'good']]]);
  });

  it('refuses a card in a circle with no place left (IKI-58-R8)', () => {
    let game = fresh();
    for (const column of [0, 1, 2, 3, 0, 1]) game = keep(game, column, ['love']);
    expect(game.patience!.placesLeft.love).toBe(0);
    const taken = ok(game.takeCard(free(game)[2]!));
    expect(code(taken.keepCurrent(['love', 'good']))).toBe('CircleFull');
    expect(ok(taken.keepCurrent(['good'])).patience!.placesLeft).toEqual({ love: 0, good: 5, needs: 6, paid: 6 });
  });

  it('allows 3 discards and refuses a fourth (IKI-58-R9, IKI-58-R10)', () => {
    let game = fresh();
    for (const column of [0, 1, 2]) game = discard(game, column);
    expect(game.patience!.discardsLeft).toBe(0);
    expect(game.patience!.turns).toBe(3);
    expect(game.cards).toHaveLength(0);
    expect(code(ok(game.takeCard(free(game)[3]!)).discardCurrent())).toBe('NoDiscardLeft');
  });

  it('needs a card on the table and at least one circle', () => {
    expect(code(fresh().keepCurrent(['love']))).toBe('NoCardOnTable');
    expect(code(fresh().discardCurrent())).toBe('NoCardOnTable');
    expect(code(ok(fresh().takeCard(4)).keepCurrent([]))).toBe('CircleInvalid');
  });
});

describe('being out', () => {
  it('is having a card in each of Passion, Mission, Profession, Vocation and Ikigai (IKI-58-R13)', () => {
    let game = fresh();
    outIn5.slice(0, 4).forEach((circles, turn) => { game = keep(game, turn % 4, circles); });
    expect(game.patience!.outcome).toBeNull();
    expect(game.patience!.regions.map((region) => region.filled)).toEqual([true, true, true, true, false]);
    game = keep(game, 0, all);
    expect(game.patience!.outcome).toBe('won');
    expect(game.patience!.turns).toBe(5);
    expect(game.patience!.emptyRegions).toEqual([]);
  });

  it('does not count a card in three circles, or in two opposite circles, for any region (IKI-58-R13)', () => {
    let game = keep(fresh(), 0, ['love', 'good', 'needs']);
    game = keep(game, 1, ['love', 'paid']);
    game = keep(game, 2, ['good', 'needs']);
    expect(game.patience!.regions.every((region) => !region.filled)).toBe(true);
  });

  it('ends the game: nothing more can be taken, kept, discarded or undone (IKI-58-R13, IKI-58-R20)', () => {
    let game = fresh();
    outIn5.forEach((circles, turn) => { game = keep(game, turn % 4, circles); });
    expect(code(game.takeCard(free(game)[1]!))).toBe('GameOver');
    expect(code(game.undo())).toBe('GameOver');
    expect(code(game.giveUp())).toBe('GameOver');
    expect(game.canUndo).toBe(false);
  });
});

describe('losing', () => {
  it('happens when every column is empty and the player is not out, and names the empty regions (IKI-58-R14)', () => {
    let game = fresh();
    // 17 cards kept in one circle each, spread so that no circle fills, then 3 discards.
    const singles: Circle[] = ['love', 'good', 'needs', 'paid'];
    for (let turn = 0; turn < 17; turn++) game = keep(game, turn % 4, [singles[turn % 4]!]);
    expect(game.patience!.outcome).toBeNull();
    for (let turn = 0; turn < 3; turn++) game = discard(game, free(game).findIndex((place) => place !== null));
    expect(game.patience!.columns.flat()).toHaveLength(0);
    expect(game.patience!.outcome).toBe('lost');
    expect(game.patience!.emptyRegions).toEqual(['Passion', 'Mission', 'Profession', 'Vocation', 'Ikigai']);
  });

  it('happens at once when no circle has a place left (IKI-58-R14)', () => {
    let game = fresh();
    // One card in all four circles, then five in love, good and needs, fill those three; five more fill paid.
    for (let turn = 0; turn < 5; turn++) game = keep(game, turn % 4, turn === 0 ? all : ['love', 'good', 'needs']);
    game = keep(game, 1, ['love', 'good', 'needs']);
    expect(game.patience!.placesLeft).toEqual({ love: 0, good: 0, needs: 0, paid: 5 });
    expect(game.patience!.outcome).toBeNull();
    for (let turn = 0; turn < 5; turn++) game = keep(game, (turn + 2) % 4, ['paid']);
    expect(game.patience!.placesLeft).toEqual({ love: 0, good: 0, needs: 0, paid: 0 });
    expect(game.patience!.outcome).toBe('lost');
    expect(game.patience!.emptyRegions).toEqual(['Passion', 'Mission', 'Profession', 'Vocation']);
  });

  it('happens when the player gives up (IKI-58-R15)', () => {
    const game = ok(keep(fresh(), 0, ['love', 'good']).giveUp());
    expect(game.patience!.outcome).toBe('lost');
    expect(game.patience!.emptyRegions).toEqual(['Mission', 'Profession', 'Vocation', 'Ikigai']);
    expect(game.cards).toHaveLength(1);
  });
});

describe('undo in Patience', () => {
  it('takes back a keep: the card is free again, its places come back and the turn is uncounted (IKI-58-R20)', () => {
    const before = keep(fresh(), 0, ['love']);
    const after = ok(keep(before, 1, ['love', 'good', 'needs']).undo());
    expect(after.patience).toEqual(before.patience);
    expect(after.cards.map((card) => card.text.value)).toEqual(['Card 4']);
  });

  it('takes back a discard and gives the discard back (IKI-58-R20)', () => {
    const after = ok(discard(fresh(), 3).undo());
    expect(after.patience).toEqual(fresh().patience);
    expect(code(after.undo())).toBe('NothingToUndo');
  });

  it('also puts a card on the table back', () => {
    const game = ok(ok(keep(fresh(), 0, ['love']).takeCard(9)).undo());
    expect(game.patience!.table).toBeNull();
    expect(game.patience!.turns).toBe(0);
  });
});

describe('what Patience leaves out (IKI-58-R19)', () => {
  it('refuses an own card, a friend round, cards from a match, a duel and a second look', () => {
    const game = keep(fresh(), 0, ['love']);
    expect(code(game.keepOwn('My own', ['love']))).toBe('NotInPatience');
    expect(code(game.startFriendRound(seeded(1)))).toBe('NotInPatience');
    expect(code(game.addFriendCards([{ text: 'From a match', circles: ['love'] }]))).toBe('NotInPatience');
    expect(game.duel).toBeNull();
    expect(game.secondLookDue).toBe(false);
  });

  it('asks for no final cut, however many cards are in all four circles', () => {
    let game = fresh();
    for (let turn = 0; turn < 5; turn++) game = keep(game, turn % 4, turn < 4 ? all : ['love']);
    expect(game.cards.filter((card) => card.region.isIkigai)).toHaveLength(4);
    expect(game.needsFinalCut).toBe(false);
  });
});

describe('a saved Patience game', () => {
  const played = () => ok(discard(keep(keep(fresh(), 0, ['love', 'good']), 1, all), 2).takeCard(19));

  it('reads back as it was written, with the card on the table (IKI-58-R12, IKI-11)', () => {
    const game = played();
    const back = SoloGame.restore(JSON.parse(JSON.stringify(game.toSnapshot())));
    expect(back).not.toBeNull();
    expect(back!.mode).toBe('patience');
    expect(back!.patience).toEqual(game.patience);
    expect(back!.cards.map((card) => card.text.value)).toEqual(['Card 4', 'Card 9']);
    expect(ok(ok(back!.putBack()).undo()).patience!.discardsLeft).toBe(3);
  });

  it('passes the checks of a saved game unchanged (IKI-11-R6)', () => {
    const snapshot = JSON.parse(JSON.stringify(ok(played().putBack()).toSnapshot()));
    expect(cleanSavedGame(snapshot)).toEqual(snapshot);
    const gaveUp = JSON.parse(JSON.stringify(ok(fresh().giveUp()).toSnapshot()));
    expect(cleanSavedGame(gaveUp)).toEqual(gaveUp);
    expect(SoloGame.restore(gaveUp)!.patience!.outcome).toBe('lost');
  });

  it('is refused when its deck is not 20 deck cards (IKI-58-R2)', () => {
    const snapshot = () => JSON.parse(JSON.stringify(keep(fresh(), 0, ['love']).toSnapshot()));
    const short = snapshot();
    short.deck.pop();
    expect(SoloGame.restore(short)).toBeNull();
    expect(cleanSavedGame(short)).toBeNull();
    const prompt = snapshot();
    prompt.deck[0] = { kind: 'prompt', circle: 'love', text: 'A question' };
    expect(SoloGame.restore(prompt)).toBeNull();
    expect(cleanSavedGame(prompt)).toBeNull();
  });

  it('is played back only as far as its history can be right: a card that was not free, or a circle over full, ends it', () => {
    const snapshot = () => JSON.parse(JSON.stringify(keep(fresh(), 0, ['love']).toSnapshot()));
    const notFree = snapshot();
    notFree.history[0].at = 2;
    expect(SoloGame.restore(notFree)!.patience!.turns).toBe(0);
    expect(SoloGame.restore(notFree)!.cards).toHaveLength(0);
    const tooFull = snapshot();
    tooFull.cards = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, text: `Card ${i}`, source: 'deck', circles: ['love'] }));
    tooFull.history = tooFull.cards.map((card: { id: number }, i: number) => ({ id: card.id, adv: true, at: [4, 9, 14, 19, 3, 8, 13][i] }));
    tooFull.nextId = 8;
    const back = SoloGame.restore(tooFull)!;
    expect(back.cards).toHaveLength(6);
    expect(back.patience!.placesLeft.love).toBe(0);
    expect(back.patience!.turns).toBe(6);
  });

  it('drops a card on the table that is not free', () => {
    const snapshot = JSON.parse(JSON.stringify(fresh().toSnapshot()));
    snapshot.table = 7;
    expect(SoloGame.restore(snapshot)!.patience!.table).toBeNull();
  });
});
