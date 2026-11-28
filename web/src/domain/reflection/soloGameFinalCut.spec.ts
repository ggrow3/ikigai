// Requirements: IKI-54-R10, IKI-54-R11, IKI-54-R12, IKI-54-R13
import { describe, expect, it } from 'vitest';
import type { Circle } from '../shared/circle';
import type { DeckItem } from './deckBuilder';
import { cleanSavedGame } from './savedGame';
import { finalCutLimit, SoloGame, type SoloResult } from './soloGame';

const all: Circle[] = ['love', 'good', 'needs', 'paid'];
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
const deck: DeckItem[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((text) => ({ kind: 'deck', text }));

/** The first cards are kept in all four circles, and one more in two circles. Ids run from 1. */
const withCentre = (count: number) => {
  let game = SoloGame.withDeck('quick', deck);
  for (let i = 0; i < count; i++) game = ok(game.keepCurrent(all));
  return ok(game.keepCurrent(['love', 'good']));
};
const keys = (game: SoloGame) => Object.fromEntries(game.cards.map((c) => [c.text.value, c.circles.key]));

describe('the final cut', () => {
  it('leaves at most 3 cards in all four circles (IKI-54-R10)', () => {
    expect(finalCutLimit).toBe(3);
  });

  it('is needed with more than 3 cards in all four circles, and not with 3 (IKI-54-R10)', () => {
    expect(withCentre(3).needsFinalCut).toBe(false);
    expect(withCentre(3).finalCutCards).toEqual([]);
    expect(withCentre(4).needsFinalCut).toBe(true);
    expect(withCentre(5).needsFinalCut).toBe(true);
  });

  it('lists every card that is in all four circles, and no other (IKI-54-R11)', () => {
    expect(withCentre(5).finalCutCards.map((c) => c.text.value)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('counts cards from a friend too', () => {
    const game = ok(withCentre(3).addFriendCards([{ text: 'Listening', circles: all }]));
    expect(game.needsFinalCut).toBe(true);
    expect(game.finalCutCards.map((c) => c.source)).toContain('friend');
  });

  it('says what is missing: 3 cards to stay, then a circle for each other card (IKI-54-R12)', () => {
    const game = withCentre(5);
    expect(game.finalCutMissing([], {})).toBe('ChooseThree');
    expect(game.finalCutMissing([1, 2], { 3: 'paid', 4: 'paid', 5: 'paid' })).toBe('ChooseThree');
    expect(game.finalCutMissing([1, 2, 3, 4], { 5: 'paid' })).toBe('ChooseThree');
    expect(game.finalCutMissing([1, 2, 2], { 4: 'paid', 5: 'paid' })).toBe('ChooseThree');
    expect(game.finalCutMissing([1, 2, 6], { 3: 'paid', 4: 'paid', 5: 'paid' })).toBe('ChooseThree');
    expect(game.finalCutMissing([1, 2, 3], {})).toBe('ChooseCircle');
    expect(game.finalCutMissing([1, 2, 3], { 4: 'paid' })).toBe('ChooseCircle');
    expect(game.finalCutMissing([1, 2, 3], { 4: 'paid', 5: 'luck' as Circle })).toBe('ChooseCircle');
    expect(game.finalCutMissing([1, 2, 3], { 4: 'paid', 5: 'needs' })).toBeNull();
  });

  it('removes the chosen circle from each card that does not stay (IKI-54-R13)', () => {
    const game = ok(withCentre(5).confirmFinalCut([1, 3, 5], { 2: 'paid', 4: 'needs' }));
    expect(keys(game)).toEqual({
      A: 'love+good+needs+paid', B: 'love+good+needs', C: 'love+good+needs+paid', D: 'love+good+paid', E: 'love+good+needs+paid', F: 'love+good',
    });
    expect(game.cards.find((c) => c.text.value === 'B')!.region.name).toBe('Loved, skilled and needed');
    expect(game.needsFinalCut).toBe(false);
  });

  it('changes nothing else about the cards (IKI-54-R13)', () => {
    const before = withCentre(5);
    const after = ok(before.confirmFinalCut([1, 2, 3], { 4: 'love', 5: 'good' }));
    expect(after.cards.map((c) => [c.id, c.text.value, c.source])).toEqual(before.cards.map((c) => [c.id, c.text.value, c.source]));
    expect(after.position).toBe(before.position);
    expect(after.keptIn).toEqual({ love: 5, good: 5, needs: 5, paid: 5 });
  });

  it('is refused, and changes nothing, when something is missing (IKI-54-R12)', () => {
    const game = withCentre(5);
    expect(game.confirmFinalCut([1, 2], { 3: 'paid', 4: 'paid', 5: 'paid' })).toEqual({ ok: false, code: 'ChooseThree' });
    expect(game.confirmFinalCut([1, 2, 3], { 4: 'paid' })).toEqual({ ok: false, code: 'ChooseCircle' });
  });

  it('is refused when it is not needed (IKI-54-R10)', () => {
    expect(withCentre(3).confirmFinalCut([1, 2, 3], {})).toEqual({ ok: false, code: 'FinalCutNotNeeded' });
  });

  it('comes back when more cards land in all four circles afterwards (IKI-54-R10)', () => {
    const cut = ok(withCentre(4).confirmFinalCut([1, 2, 3], { 4: 'paid' }));
    const more = ok(cut.keepOwn('Teaching', all));
    expect(more.needsFinalCut).toBe(true);
    expect(more.finalCutCards.map((c) => c.text.value)).toEqual(['A', 'B', 'C', 'Teaching']);
  });

  it('is not in the undo history: undo still steps back from the last card kept (IKI-6-R2)', () => {
    const cut = ok(withCentre(4).confirmFinalCut([1, 2, 3], { 4: 'paid' }));
    const undone = ok(cut.undo());
    expect(undone.cards.map((c) => c.text.value)).toEqual(['A', 'B', 'C', 'D']);
    expect(undone.cards[3]!.circles.key).toBe('love+good+needs');
  });

  it('is saved with the game (IKI-54-R13)', () => {
    const cut = ok(withCentre(5).confirmFinalCut([1, 3, 5], { 2: 'paid', 4: 'needs' }));
    const restored = SoloGame.restore(cleanSavedGame(JSON.parse(JSON.stringify(cut.toSnapshot()))))!;
    expect(keys(restored)).toEqual(keys(cut));
  });
});
