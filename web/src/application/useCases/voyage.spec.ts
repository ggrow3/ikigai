// Requirements: IKI-62-R2, IKI-62-R4, IKI-62-R5, IKI-62-R7, IKI-62-R8, IKI-62-R9, IKI-62-R12, IKI-62-R13, IKI-62-R15,
// IKI-62-R17, IKI-62-R18, IKI-62-R19, IKI-62-R20, IKI-62-R21, IKI-62-R29
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { SoloGame } from '@/domain/reflection/soloGame';
import type { SoloGameRepository } from '@/domain/reflection/soloGameRepository';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useSoloStore } from '../stores/soloStore';
import { loadSoloGame } from './loadSoloGame';
import { startSoloGame } from './startSoloGame';
import { castOff, decideCard, letGo, putAshore, sailOn, setSail, takeAboard, takeBackAboard, undoDecision, writeCardAboard } from './voyage';

/** A repository that remembers what it was given, in memory. */
class MemoryRepository implements SoloGameRepository {
  saved: SoloGame | null = null;
  saves = 0;
  load() { return this.saved; }
  save(game: SoloGame) { this.saved = game; this.saves++; }
  remove() { this.saved = null; }
}

let repository: MemoryRepository;
const voyage = () => useSoloStore().game!.voyage!;

beforeEach(() => {
  setActivePinia(createPinia());
  repository = new MemoryRepository();
  providePorts({ soloGames: repository, random: seeded(4) });
});

/** Sets sail and takes this many cards of the dock aboard. */
function aboard(count: number) {
  setSail();
  for (const card of voyage().dock.slice(0, count)) takeAboard(card);
}
/** Decides every card left at the island: each goes in. */
function everyCardIn() {
  while (voyage().current) decideCard(true);
}

describe('setSail', () => {
  it('puts a new voyage at the dock and saves it (IKI-62-R2)', () => {
    setSail();
    const game = useSoloStore().game!;
    expect(game.mode).toBe('voyage');
    expect(voyage().stage).toBe('dock');
    expect(voyage().dock).toHaveLength(20);
    expect(repository.saved).toBe(game);
  });

  it('replaces a saved game (IKI-62-R2)', () => {
    startSoloGame('quick');
    setSail();
    expect(repository.saved!.mode).toBe('voyage');
    expect(repository.saved!.cards).toEqual([]);
  });
});

describe('at the dock', () => {
  it('takes a card aboard, puts one ashore and writes one, and saves each time (IKI-62-R4, IKI-62-R5, IKI-62-R29)', () => {
    setSail();
    const [first, second] = voyage().dock;
    expect(takeAboard(first!)).toBeNull();
    expect(takeAboard(second!)).toBeNull();
    expect(putAshore(first!)).toBeNull();
    expect(writeCardAboard('Restoring old bikes')).toBeNull();
    expect(voyage().aboard.map((card) => [card.text, card.own])).toEqual([[second, false], ['Restoring old bikes', true]]);
    expect(repository.saves).toBe(5);
    expect(repository.saved).toBe(useSoloStore().game);
  });

  it('gives back the rule that refused, and saves nothing then (IKI-62-R7)', () => {
    aboard(12);
    const saves = repository.saves;
    expect(takeAboard(voyage().dock[12]!)).toBe('ShipFull');
    expect(writeCardAboard('Restoring old bikes')).toBe('ShipFull');
    expect(takeAboard('Juggling')).toBe('NotOnDock');
    expect(writeCardAboard('  ')).toBe('TextInvalid');
    expect(voyage().aboard).toHaveLength(12);
    expect(repository.saves).toBe(saves);
  });

  it('casts off once 6 cards are aboard (IKI-62-R8, IKI-62-R9)', () => {
    aboard(5);
    expect(castOff()).toBe('TooFewAboard');
    expect(voyage().stage).toBe('dock');
    takeAboard(voyage().dock[5]!);
    expect(castOff()).toBeNull();
    expect([voyage().stage, voyage().island, voyage().at]).toEqual(['island', 0, 0]);
  });
});

describe('at an island', () => {
  beforeEach(() => {
    aboard(6);
    castOff();
  });

  it('decides a card and takes the decision back (IKI-62-R12, IKI-62-R13, IKI-62-R15)', () => {
    const first = voyage().current!.text;
    expect(decideCard(true)).toBeNull();
    expect(voyage().aboard.find((card) => card.text === first)!.circles).toEqual(['love']);
    expect(decideCard(false)).toBeNull();
    expect(voyage().at).toBe(2);
    expect(undoDecision()).toBeNull();
    expect(undoDecision()).toBeNull();
    expect(voyage().current!.text).toBe(first);
    expect(voyage().aboard.every((card) => card.circles.length === 0)).toBe(true);
    expect(undoDecision()).toBe('NothingToUndo');
  });

  it('saves after every decision, so that a reload returns to the same card (IKI-62-R29)', () => {
    decideCard(true);
    decideCard(false);
    const card = voyage().current!.text;
    // What was saved is read back as a file would be.
    repository.saved = SoloGame.restore(JSON.parse(JSON.stringify(repository.saved!.toSnapshot())));
    useSoloStore().replace(null);
    loadSoloGame();
    expect([voyage().stage, voyage().island, voyage().at]).toEqual(['island', 0, 2]);
    expect(voyage().current!.text).toBe(card);
  });

  it('sails on to the next island only when this one is finished (IKI-62-R17)', () => {
    expect(sailOn()).toBe('IslandNotFinished');
    everyCardIn();
    expect(sailOn()).toBeNull();
    expect([voyage().island, voyage().at, voyage().circle]).toEqual([1, 0, 'good']);
  });

  it('brings a card back after the third island, to be taken aboard or let go (IKI-62-R18, IKI-62-R19, IKI-62-R20)', () => {
    for (let island = 0; island < 3; island++) {
      everyCardIn();
      sailOn();
    }
    expect(voyage().stage).toBe('return');
    const back = voyage().back!;
    expect(voyage().left).toContain(back);

    const waiting = useSoloStore().game;
    expect(takeBackAboard(['paid'])).toBe('CircleInvalid');
    expect(takeBackAboard(['love', 'needs'])).toBeNull();
    expect(voyage().aboard.find((card) => card.text === back)!.circles).toEqual(['love', 'needs']);
    expect([voyage().stage, voyage().island]).toEqual(['island', 3]);

    // The other answer, from the same moment.
    useSoloStore().replace(waiting);
    expect(letGo()).toBeNull();
    expect(voyage().aboard).toHaveLength(6);
    expect(voyage().left).toContain(back);
  });

  it('arrives after the fourth island, with its cards kept and saved (IKI-62-R21)', () => {
    for (let island = 0; island < 3; island++) {
      everyCardIn();
      sailOn();
    }
    letGo();
    everyCardIn();
    expect(useSoloStore().game!.cards).toEqual([]);
    expect(sailOn()).toBeNull();
    expect(voyage().stage).toBe('arrived');
    expect(useSoloStore().game!.cards).toHaveLength(6);
    expect(useSoloStore().game!.cards.every((card) => card.region.key === 'love+good+needs+paid')).toBe(true);
    expect(repository.saved).toBe(useSoloStore().game);
  });
});

describe('without a voyage', () => {
  it('refuses every move when there is no game', () => {
    expect(takeAboard('Making music')).toBe('NoCardOnTable');
    expect(decideCard(true)).toBe('NoCardOnTable');
  });

  it('refuses every move in a Quick or a Full game', () => {
    startSoloGame('quick');
    expect(takeAboard('Making music')).toBe('NotOnVoyage');
    expect(castOff()).toBe('NotOnVoyage');
    expect(decideCard(true)).toBe('NotOnVoyage');
    expect(sailOn()).toBe('NotOnVoyage');
  });
});
