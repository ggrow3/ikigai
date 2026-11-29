// Requirements: IKI-59-R2, IKI-59-R3, IKI-59-R4, IKI-59-R5, IKI-59-R6, IKI-59-R7, IKI-59-R8, IKI-59-R9, IKI-59-R10, IKI-59-R11, IKI-59-R12,
// IKI-59-R13, IKI-59-R17
import { describe, expect, it } from 'vitest';
import { deckCards } from '@/data/deck';
import { cleanSavedGame } from './savedGame';
import { SoloGame, sweepRules, type SoloResult } from './soloGame';
import { seeded } from './testSupport';

const texts = Array.from({ length: 17 }, (_, i) => `Card ${i}`);
// Doubts in the top left corner's neighbours and in the far corner:
//    0  [1]  2   3   4
//    5  [6]  7   8   9
//   10  11  12  13  14
//   15  16  17  18 [19]
const doubts = [1, 6, 19];
const placed = () => SoloGame.sweepWith(texts, doubts);
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.game;
};
const code = (result: SoloResult) => (result.ok ? null : result.code);
const random = seeded(3);
const tile = (game: SoloGame, at: number) => game.sweep!.tiles[at]!;
/** Turns a card tile and keeps its card in love. */
const keepAt = (game: SoloGame, at: number) => ok(ok(game.turnTile(at, random)).keepCurrent(['love']));
const discardAt = (game: SoloGame, at: number) => ok(ok(game.turnTile(at, random)).discardCurrent());
const cardTiles = Array.from({ length: 20 }, (_, i) => i).filter((at) => !doubts.includes(at));

describe('the numbers of Sweep', () => {
  it('are 20 tiles, 5 by 4, with 17 cards and 3 doubts (IKI-59-R2, IKI-59-R3)', () => {
    expect(sweepRules).toEqual({ tiles: 20, columns: 5, rows: 4, cards: 17, doubts: 3 });
  });
});

describe('a new game of Sweep', () => {
  it('lays 20 tiles face down in 4 rows of 5, with nothing placed yet (IKI-59-R2)', () => {
    const game = SoloGame.startSweep();
    expect(game.mode).toBe('sweep');
    const view = game.sweep!;
    expect(view.tiles).toHaveLength(20);
    expect(view.tiles.every((t) => t.state === 'down' && t.number === null && t.text === null)).toBe(true);
    expect([view.tiles[7]!.row, view.tiles[7]!.column]).toEqual([2, 3]);
    expect([view.tiles[19]!.row, view.tiles[19]!.column]).toEqual([4, 5]);
    expect([view.doubtsLeft, view.doubtsTurned, view.flagged, view.kept, view.table, view.outcome]).toEqual([3, 0, 0, 0, null, null]);
    expect(game.deck).toHaveLength(0);
    expect(SoloGame.start('quick', seeded(1)).sweep).toBeNull();
  });

  it('places 3 doubts away from the first tile turned, and 17 different deck cards (IKI-59-R3)', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const first = seed % 20;
      const game = ok(SoloGame.startSweep().turnTile(first, seeded(seed)));
      expect(game.sweep!.tiles[first]!.state).toBe('table');
      expect(game.deck).toHaveLength(17);
      expect(new Set(game.deck.map((item) => item.text)).size).toBe(17);
      expect(game.deck.every((item) => item.kind === 'deck' && deckCards.includes(item.text))).toBe(true);
      const snapshot = game.toSnapshot();
      expect(new Set(snapshot.doubts).size).toBe(3);
      expect(snapshot.doubts!.includes(first)).toBe(false);
      expect(snapshot.doubts!.every((at) => at >= 0 && at < 20)).toBe(true);
    }
    const where = new Set(Array.from({ length: 40 }, (_, seed) => ok(SoloGame.startSweep().turnTile(0, seeded(seed + 1))).toSnapshot().doubts!.join(',')));
    expect(where.size).toBeGreaterThan(20);
  });
});

describe('turning a tile that hides a card', () => {
  it('puts its card on the table to be sorted (IKI-59-R4)', () => {
    const game = ok(placed().turnTile(0, random));
    expect(game.current).toEqual({ kind: 'deck', text: 'Card 0' });
    expect(game.sweep!.table).toBe(0);
    expect([tile(game, 0).state, tile(game, 0).text, tile(game, 0).number]).toEqual(['table', 'Card 0', null]);
    // Tile 7 is the sixth card tile: tiles 1 and 6 hide doubts.
    expect(ok(placed().turnTile(7, random)).current!.text).toBe('Card 5');
  });

  it('lets no other tile be turned while a card is on the table (IKI-59-R6)', () => {
    const game = ok(placed().turnTile(0, random));
    expect(code(game.turnTile(2, random))).toBe('CardOnTable');
    expect(code(game.turnTile(1, random))).toBe('CardOnTable');
  });

  it('shows the number of doubts that touch the tile once its card is kept or discarded (IKI-59-R5)', () => {
    let game = keepAt(placed(), 0);
    expect([tile(game, 0).state, tile(game, 0).number]).toEqual(['turned', 2]);
    game = discardAt(game, 12);
    expect(tile(game, 12).number).toBe(1);
    game = keepAt(game, 13);
    expect(tile(game, 13).number).toBe(1);
    game = keepAt(game, 16);
    expect(tile(game, 16).number).toBe(0);
    game = keepAt(game, 5);
    expect(tile(game, 5).number).toBe(2);
    expect(game.cards.map((card) => card.text.value)).toEqual(['Card 0', 'Card 11', 'Card 14', 'Card 4']);
    expect(game.sweep!.kept).toBe(4);
    expect(game.sweep!.table).toBeNull();
  });

  it('refuses a tile that is not face down', () => {
    const game = keepAt(placed(), 0);
    expect(code(game.turnTile(0, random))).toBe('NotFaceDown');
    expect(code(game.turnTile(20, random))).toBe('NotFaceDown');
    expect(code(game.turnTile(-1, random))).toBe('NotFaceDown');
    expect(code(game.turnTile(2.5, random))).toBe('NotFaceDown');
    expect(code(placed().keepCurrent(['love']))).toBe('NoCardOnTable');
    expect(code(ok(placed().turnTile(0, random)).keepCurrent([]))).toBe('CircleInvalid');
  });
});

describe('turning a doubt', () => {
  it('takes the card kept last and says which (IKI-59-R7)', () => {
    const game = ok(keepAt(keepAt(placed(), 0), 2).turnTile(1, random));
    expect(game.cards.map((card) => card.text.value)).toEqual(['Card 0']);
    expect(game.sweep!.loss).toEqual({ text: 'Card 1' });
    expect([tile(game, 1).state, tile(game, 1).number]).toEqual(['doubt', null]);
    expect([game.sweep!.doubtsLeft, game.sweep!.doubtsTurned, game.sweep!.kept]).toEqual([2, 1, 1]);
    expect(game.sweep!.table).toBeNull();
    // The tile of the lost card stays turned, with its number.
    expect([tile(game, 2).state, tile(game, 2).number]).toEqual(['turned', 2]);
    // The next move clears what was said.
    expect(ok(game.turnTile(3, random)).sweep!.loss).toBeNull();
  });

  it('takes nothing when no card is kept, and says so (IKI-59-R8)', () => {
    const game = ok(discardAt(placed(), 0).turnTile(6, random));
    expect(game.cards).toHaveLength(0);
    expect(game.sweep!.loss).toEqual({ text: null });
    expect(game.sweep!.doubtsLeft).toBe(2);
  });

  it('ends the game as lost at the third, and turns every tile face up (IKI-59-R12)', () => {
    let game = keepAt(placed(), 0);
    for (const at of doubts) game = ok(game.turnTile(at, random));
    const view = game.sweep!;
    expect(view.outcome).toBe('lost');
    expect(view.doubtsTurned).toBe(3);
    expect(view.tiles.filter((t) => t.state === 'doubt').map((t) => t.tile)).toEqual(doubts);
    expect(view.tiles.filter((t) => t.state === 'shown')).toHaveLength(16);
    expect(tile(game, 7).text).toBe('Card 5');
    expect(view.tiles.some((t) => t.state === 'down' || t.state === 'flagged')).toBe(false);
    expect(code(game.turnTile(7, random))).toBe('GameOver');
    expect(code(game.flagTile(7))).toBe('GameOver');
    expect(game.isDeckFinished).toBe(true);
  });
});

describe('flags', () => {
  it('mark a face-down tile, and come off when the tile is flagged again (IKI-59-R9)', () => {
    const flagged = ok(placed().flagTile(1));
    expect(tile(flagged, 1).state).toBe('flagged');
    expect(flagged.sweep!.flagged).toBe(1);
    const off = ok(flagged.flagTile(1));
    expect(tile(off, 1).state).toBe('down');
    expect(off.sweep!.flagged).toBe(0);
    expect(ok(SoloGame.startSweep().flagTile(4)).sweep!.flagged).toBe(1);
  });

  it('keep a tile from being turned until they are taken off (IKI-59-R10)', () => {
    const flagged = ok(placed().flagTile(2));
    expect(code(flagged.turnTile(2, random))).toBe('Flagged');
    expect(ok(ok(flagged.flagTile(2)).turnTile(2, random)).current!.text).toBe('Card 1');
  });

  it('cannot be put on a tile that is turned', () => {
    expect(code(keepAt(placed(), 0).flagTile(0))).toBe('NotFaceDown');
    expect(code(placed().flagTile(20))).toBe('NotFaceDown');
  });
});

describe('winning', () => {
  it('is turning and deciding every card; with no doubt turned it is a clean sweep (IKI-59-R13)', () => {
    let game = placed();
    for (const at of cardTiles.slice(0, 16)) game = keepAt(game, at);
    expect(game.sweep!.outcome).toBeNull();
    game = discardAt(game, cardTiles[16]!);
    expect(game.sweep!.outcome).toBe('won');
    expect(game.sweep!.clean).toBe(true);
    expect(game.cards).toHaveLength(16);
    expect(code(game.turnTile(1, random))).toBe('GameOver');
  });

  it('is still won with a doubt turned on the way, but not clean (IKI-59-R13)', () => {
    let game = ok(placed().turnTile(19, random));
    for (const at of cardTiles) game = keepAt(game, at);
    expect([game.sweep!.outcome, game.sweep!.clean, game.sweep!.doubtsTurned]).toEqual(['won', false, 1]);
  });
});

describe('what Sweep leaves out (IKI-59-R17)', () => {
  it('refuses an own card, a friend round, cards from a match and an undo', () => {
    const game = keepAt(placed(), 0);
    expect(code(game.keepOwn('My own', ['love']))).toBe('NotInSweep');
    expect(code(game.startFriendRound(seeded(1)))).toBe('NotInSweep');
    expect(code(game.addFriendCards([{ text: 'From a match', circles: ['love'] }]))).toBe('NotInSweep');
    expect(code(game.undo())).toBe('NotInSweep');
    expect(game.canUndo).toBe(false);
    expect(game.duel).toBeNull();
    expect(game.secondLookDue).toBe(false);
    expect(game.patience).toBeNull();
  });

  it('asks for no final cut', () => {
    let game = placed();
    for (const at of cardTiles.slice(0, 5)) game = ok(ok(game.turnTile(at, random)).keepCurrent(['love', 'good', 'needs', 'paid']));
    expect(game.needsFinalCut).toBe(false);
  });
});

describe('a saved game of Sweep', () => {
  const played = () => ok(ok(ok(discardAt(keepAt(keepAt(placed(), 0), 2), 12).turnTile(6, random)).flagTile(19)).turnTile(7, random));

  it('reads back as it was written (IKI-59-R5, IKI-59-R7, IKI-11)', () => {
    const game = played();
    const back = SoloGame.restore(JSON.parse(JSON.stringify(game.toSnapshot())))!;
    expect(back.mode).toBe('sweep');
    expect({ ...back.sweep!, loss: null }).toEqual({ ...game.sweep!, loss: null });
    expect(back.cards.map((card) => card.text.value)).toEqual(['Card 0']);
    expect(back.current!.text).toBe('Card 5');
  });

  it('passes the checks of a saved game unchanged (IKI-11-R6)', () => {
    const snapshot = JSON.parse(JSON.stringify(played().toSnapshot()));
    expect(cleanSavedGame(snapshot)).toEqual(snapshot);
    const fresh = JSON.parse(JSON.stringify(ok(SoloGame.startSweep().flagTile(3)).toSnapshot()));
    expect(cleanSavedGame(fresh)).toEqual(fresh);
    expect(SoloGame.restore(fresh)!.sweep!.flagged).toBe(1);
  });

  it('is refused when its cards and its doubts cannot be a game of Sweep', () => {
    const snapshot = () => JSON.parse(JSON.stringify(keepAt(placed(), 0).toSnapshot()));
    const short = snapshot();
    short.deck.pop();
    expect(SoloGame.restore(short)).toBeNull();
    expect(cleanSavedGame(short)).toBeNull();
    const twoDoubts = snapshot();
    twoDoubts.doubts = [1, 6];
    expect(SoloGame.restore(twoDoubts)).toBeNull();
    expect(cleanSavedGame(twoDoubts)).toBeNull();
    const offTheGrid = snapshot();
    offTheGrid.doubts = [1, 6, 20];
    expect(SoloGame.restore(offTheGrid)).toBeNull();
    expect(cleanSavedGame(offTheGrid)).toBeNull();
  });

  it('drops marks that cannot be right', () => {
    const snapshot = JSON.parse(JSON.stringify(keepAt(placed(), 0).toSnapshot()));
    snapshot.hit = [2, 6, 6];
    snapshot.flags = [0, 6, 6, 25];
    snapshot.table = 0;
    const back = SoloGame.restore(snapshot)!;
    expect(back.sweep!.doubtsTurned).toBe(1);
    expect(back.sweep!.flagged).toBe(0);
    expect(back.sweep!.table).toBeNull();
  });
});
