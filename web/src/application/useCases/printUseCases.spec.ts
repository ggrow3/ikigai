// Requirements: IKI-39-R2, IKI-39-R3, IKI-39-R4, IKI-39-R5, IKI-39-R8, IKI-40-R25
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { seeded } from '@/domain/reflection/testSupport';
import { SoloGame } from '@/domain/reflection/soloGame';
import { providePorts } from '../ports';
import { printPlanFor, soloCardsToPrint } from '../queries/print';
import { usePrintStore } from '../stores/printStore';
import { useSoloStore } from '../stores/soloStore';
import { addCustomCard, addSoloCardsToPrint, changePrintOptions, openPrintPage, removeCustomCard } from './printTheGame';

let kept: unknown;
let saves: number;

beforeEach(() => {
  setActivePinia(createPinia());
  kept = null;
  saves = 0;
  providePorts({
    soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1),
    printOptions: { load: () => kept, save: (options) => { kept = JSON.parse(JSON.stringify(options)); saves++; } },
  });
});

describe('the print page', () => {
  it('opens with the default options where none were kept (IKI-39-R1)', () => {
    openPrintPage('en-GB');
    expect(usePrintStore().options).toMatchObject({ paper: 'A4', players: 4, tables: 1, deckSize: 'full' });
    expect(printPlanFor(usePrintStore().options).pages).toBe(21);
  });

  it('remembers the options on this device (IKI-39-R8)', () => {
    openPrintPage('en-GB');
    changePrintOptions({ players: 6, ink: 'mono' });
    expect(saves).toBe(1);

    setActivePinia(createPinia());
    openPrintPage('en-US');
    expect(usePrintStore().options).toMatchObject({ paper: 'A4', players: 6, ink: 'mono' });
  });

  it('changes the plan when an option changes (IKI-39-R2, IKI-39-R3)', () => {
    openPrintPage('en-GB');
    changePrintOptions({ players: 6 });
    const plan = printPlanFor(usePrintStore().options);
    expect([plan.blanks.needed, plan.mats]).toEqual([90, 6]);
  });

  it('suggests tables when the players become 9 or more, and one table when they become fewer (IKI-40-R25)', () => {
    openPrintPage('en-GB');
    changePrintOptions({ players: 14 });
    expect(usePrintStore().options.tables).toBe(3);
    // The host can still choose another number of tables.
    changePrintOptions({ tables: 4 });
    expect(usePrintStore().options).toMatchObject({ players: 14, tables: 4 });
    changePrintOptions({ players: 5 });
    expect(usePrintStore().options.tables).toBe(1);
  });

  it('works where nothing can be kept', () => {
    providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1) });
    openPrintPage('en-GB');
    changePrintOptions({ players: 3 });
    expect(usePrintStore().options.players).toBe(3);
  });
});

describe('custom cards', () => {
  it('are added under the card text rules and can be taken off again (IKI-39-R4)', () => {
    openPrintPage('en-GB');
    expect(addCustomCard('  Mending   bikes ')).toBe(true);
    expect(addCustomCard('x'.repeat(120))).toBe(false);
    expect(addCustomCard('Keeping bees')).toBe(true);
    expect(usePrintStore().options.customCards).toEqual(['Mending bikes', 'Keeping bees']);

    removeCustomCard('Mending bikes');
    expect(usePrintStore().options.customCards).toEqual(['Keeping bees']);
    expect((kept as { customCards: string[] }).customCards).toEqual(['Keeping bees']);
  });

  it('can be the cards the host wrote in their solo game, and not its deck cards (IKI-39-R5)', () => {
    const game = SoloGame.restore({
      v: 1, phase: 'play', mode: 'quick', deck: [{ kind: 'deck', text: 'Growing veg' }], pos: 1, history: [], friendQueue: [], pending: [], nextId: 4,
      cards: [
        { id: 1, text: 'Growing veg', source: 'deck', circles: ['love'] },
        { id: 2, text: 'Fixing radios', source: 'own', circles: ['good'] },
        { id: 3, text: 'Reading maps', source: 'prompt', circles: ['love', 'good'] },
      ],
    })!;
    useSoloStore().replace(game);
    openPrintPage('en-GB');

    expect(soloCardsToPrint()).toEqual(['Fixing radios', 'Reading maps']);
    expect(addSoloCardsToPrint()).toBe(2);
    expect(usePrintStore().options.customCards).toEqual(['Fixing radios', 'Reading maps']);
    // Adding them again adds nothing.
    expect(addSoloCardsToPrint()).toBe(0);
  });

  it('are not offered where there is no solo game', () => {
    openPrintPage('en-GB');
    expect(soloCardsToPrint()).toEqual([]);
  });
});
