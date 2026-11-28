// Requirements: IKI-35-R1, IKI-35-R2, IKI-36-R2, IKI-36-R3, IKI-36-R4, IKI-36-R5, IKI-36-R6, IKI-36-R7, IKI-36-R8, IKI-36-R9, IKI-37-R1, IKI-37-R2,
// IKI-37-R3, IKI-37-R5, IKI-37-R6, IKI-37-R7, IKI-37-R8, IKI-38-R2, IKI-38-R3, IKI-38-R4, IKI-38-R5, IKI-38-R6, IKI-38-R7, IKI-38-R8, IKI-38-R9,
// IKI-39-R1, IKI-39-R2, IKI-39-R3, IKI-39-R4, IKI-39-R5, IKI-39-R7, IKI-39-R9, IKI-39-R10, IKI-40-R24, IKI-40-R25, IKI-40-R26
import { mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { providePorts } from '@/application/ports';
import { useSoloStore } from '@/application/stores/soloStore';
import { SoloGame } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import { messages } from '../../i18n/messages.en';
import HomeView from '../HomeView.vue';
import CardSheet from './CardSheet.vue';
import PlayMat from './PlayMat.vue';
import PrintView from './PrintView.vue';
import RulesSheet from './RulesSheet.vue';
import ScoreSheet from './ScoreSheet.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const global = { plugins: [router] };
const named = (wrapper: VueWrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name || b.attributes('aria-label') === name);
const field = (wrapper: VueWrapper, label: string) => {
  const found = wrapper.findAll('label').find((l) => l.text().startsWith(label));
  return found!.attributes('for') ? wrapper.find(`[id="${found!.attributes('for')}"]`) : found!.find('input');
};
const summary = (wrapper: VueWrapper) => wrapper.findAll('.summary li').map((li) => li.text());

let kept: unknown;
beforeEach(() => {
  setActivePinia(createPinia());
  kept = null;
  providePorts({
    soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1),
    printOptions: { load: () => kept, save: (options) => { kept = JSON.parse(JSON.stringify(options)); } },
  });
  vi.stubGlobal('print', vi.fn());
  // The paper size follows the place the browser says it is in: here, one that uses A4.
  vi.stubGlobal('navigator', { language: 'en-GB' });
});
afterEach(() => vi.unstubAllGlobals());

const page = () => mount(PrintView, { global, attachTo: document.body });

describe('the home screen', () => {
  it('leads to the print page (IKI-35-R1)', () => {
    expect(named(mount(HomeView, { global }), 'Print the game')!.attributes('href')).toBe('/print');
  });
});

describe('the print page with the default options', () => {
  it('lists what will print and the page count (IKI-39-R1, IKI-39-R2)', () => {
    const wrapper = page();
    expect(wrapper.get('h1').text()).toBe('Print the game');
    expect(summary(wrapper)).toEqual([
      '5 sheets of deck cards (45 cards)', '2 sheets of prompt cards (16 cards)', '6 sheets of blank cards (54 cards; 48 are needed)',
      '4 play mats', '1 score sheet', '1 sheet of vote tokens (8 tokens)', 'The rules sheet, 2 pages',
    ]);
    expect(wrapper.get('.total').text()).toBe('21 pages in all');
    wrapper.unmount();
  });

  it('shows every page in the preview, card sheets first (IKI-35-R2, IKI-36-R7)', () => {
    const wrapper = page();
    const pages = wrapper.findAll('.page');
    expect(pages).toHaveLength(21);
    expect(pages.slice(0, 13).every((p) => p.classes('cards'))).toBe(true);
    expect(wrapper.findAll('.page.mat')).toHaveLength(4);
    expect(wrapper.findAll('.page.score')).toHaveLength(1);
    expect(wrapper.findAll('.page.tokens')).toHaveLength(1);
    expect(wrapper.findAll('.page.rules')).toHaveLength(2);
    wrapper.unmount();
  });

  it('has a Print button that opens the browser’s print dialog, with the note about scale beside it (IKI-39-R7, IKI-39-R10)', async () => {
    const wrapper = page();
    expect(wrapper.get('.print-bar').text()).toContain('Set scale to 100% or Actual size');
    await named(wrapper, 'Print')!.trigger('click');
    expect(globalThis.print).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('keeps the options and the buttons out of what is printed (IKI-39-R7)', () => {
    const wrapper = page();
    expect(wrapper.get('.options').classes()).toContain('no-print');
    expect(wrapper.get('.print-bar').classes()).toContain('no-print');
    expect(wrapper.find('.preview button').exists()).toBe(false);
    wrapper.unmount();
  });
});

describe('changing the options', () => {
  it('sets the blank cards and the mats from the player count (IKI-39-R3)', async () => {
    const wrapper = page();
    await field(wrapper, 'Players').setValue('6');
    expect(summary(wrapper)).toContain('10 sheets of blank cards (90 cards; 90 are needed)');
    expect(summary(wrapper)).toContain('6 play mats');
    expect(wrapper.findAll('.page.mat')).toHaveLength(6);
    wrapper.unmount();
  });

  it('suggests tables for 9 or more players, with a score sheet for each (IKI-40-R25, IKI-40-R26)', async () => {
    const wrapper = page();
    await field(wrapper, 'Players').setValue('14');
    expect((field(wrapper, 'Tables').element as HTMLSelectElement).value).toBe('3');
    expect(wrapper.text()).toContain('Tables of 5, 5 and 4');
    expect(summary(wrapper)).toContain('14 play mats');
    expect(summary(wrapper)).toContain('3 score sheets');
    wrapper.unmount();
  });

  it('leaves out what is unticked (IKI-39-R1)', async () => {
    const wrapper = page();
    await field(wrapper, 'Deck cards').setValue(false);
    await field(wrapper, 'Vote tokens').setValue(false);
    expect(summary(wrapper).some((line) => line.includes('deck cards'))).toBe(false);
    expect(wrapper.findAll('.page.tokens')).toHaveLength(0);
    expect(wrapper.get('.total').text()).toBe('15 pages in all');
    wrapper.unmount();
  });

  it('adds a back sheet after each card sheet (IKI-36-R8)', async () => {
    const wrapper = page();
    await field(wrapper, 'Card backs').setValue(true);
    expect(wrapper.findAll('.page.cards')).toHaveLength(26);
    expect(wrapper.findAll('.page.cards.back')).toHaveLength(13);
    expect(wrapper.findAll('.page.cards')[1]!.classes()).toContain('back');
    wrapper.unmount();
  });

  it('prints the large mat on four pages for each player (IKI-37-R3)', async () => {
    const wrapper = page();
    await field(wrapper, 'Large play mat').setValue(true);
    expect(wrapper.findAll('.page.mat')).toHaveLength(16);
    expect(wrapper.findAll('.page.mat')[3]!.text()).toContain('part 4 of 4');
    wrapper.unmount();
  });

  it('warns before printing a set of more than 40 pages (IKI-39-R9)', async () => {
    const wrapper = page();
    expect(wrapper.find('.print-bar [role="alert"]').exists()).toBe(false);
    await field(wrapper, 'Card backs').setValue(true);
    await field(wrapper, 'Large play mat').setValue(true);
    expect(wrapper.get('.print-bar [role="alert"]').text()).toBe('This set is 46 pages. Check that before you print.');
    wrapper.unmount();
  });

  it('marks the preview for black and white, and for the paper size (IKI-36-R6)', async () => {
    const wrapper = page();
    expect(wrapper.get('.preview').classes()).toEqual(expect.arrayContaining(['colour', 'a4']));
    await field(wrapper, 'Ink').setValue('mono');
    await field(wrapper, 'Paper size').setValue('Letter');
    expect(wrapper.get('.preview').classes()).toEqual(expect.arrayContaining(['mono', 'letter']));
    wrapper.unmount();
  });

  it('are still there when the page is opened again (IKI-39-R8)', async () => {
    const first = page();
    await field(first, 'Players').setValue('7');
    first.unmount();

    setActivePinia(createPinia());
    const again = page();
    expect((field(again, 'Players').element as HTMLSelectElement).value).toBe('7');
    again.unmount();
  });
});

describe('custom cards', () => {
  it('refuse a card of 120 characters with the 80-character message (IKI-39-R4)', async () => {
    const wrapper = page();
    await field(wrapper, 'Add a card to the deck').setValue('x'.repeat(120));
    await wrapper.get('form.custom').trigger('submit');
    expect(wrapper.get('form.custom [role="alert"]').text()).toBe('A card needs 1 to 80 characters.');
    expect(wrapper.findAll('.custom-cards li')).toHaveLength(0);
    wrapper.unmount();
  });

  it('are printed as deck cards after the built-in deck (IKI-39-R4)', async () => {
    const wrapper = page();
    for (const text of ['Mending bikes', 'Reading aloud', 'Keeping bees']) {
      await field(wrapper, 'Add a card to the deck').setValue(text);
      await wrapper.get('form.custom').trigger('submit');
    }
    expect(wrapper.findAll('.custom-cards li').map((li) => li.text())).toEqual(expect.arrayContaining([expect.stringContaining('Keeping bees')]));
    expect(summary(wrapper)[0]).toBe('6 sheets of deck cards (48 cards)');
    const deckCards = wrapper.findAll('.print-card.deck .words').map((p) => p.text());
    expect(deckCards.slice(-3)).toEqual(['Mending bikes', 'Reading aloud', 'Keeping bees']);

    await named(wrapper, 'Remove the card: Reading aloud')!.trigger('click');
    expect(summary(wrapper)[0]).toBe('6 sheets of deck cards (47 cards)');
    wrapper.unmount();
  });

  it('can be the cards the host wrote in their solo game (IKI-39-R5)', async () => {
    useSoloStore().replace(SoloGame.restore({
      v: 1, phase: 'play', mode: 'quick', deck: [{ kind: 'deck', text: 'Growing veg' }], pos: 1, history: [], friendQueue: [], pending: [], nextId: 3,
      cards: [{ id: 1, text: 'Growing veg', source: 'deck', circles: ['love'] }, { id: 2, text: 'Fixing radios', source: 'own', circles: ['good'] }],
    })!);
    const wrapper = page();
    await named(wrapper, 'Add the 1 card I wrote in my solo game')!.trigger('click');
    expect(wrapper.findAll('.custom-cards li')[0]!.text()).toContain('Fixing radios');
    wrapper.unmount();
  });

  it('are not offered from a solo game where there is none', () => {
    const wrapper = page();
    expect(wrapper.findAll('button').some((b) => b.text().includes('solo game'))).toBe(false);
    wrapper.unmount();
  });
});

describe('a sheet of cards', () => {
  const sheet = (cards: unknown[], more = {}) => mount(CardSheet, { props: { sheet: { kind: 'deck', number: 2, back: false, first: false, cards, ...more } as never }, global });

  it('names its kind and number in a header outside the cards, and says to print at actual size on the first sheet (IKI-36-R2, IKI-36-R7)', () => {
    const second = sheet([{ kind: 'deck', text: 'Making music', number: 10 }]);
    expect(second.get('.page-head').text()).toBe('Deck cards, sheet 2');
    expect(second.get('.page-head').element.closest('.grid')).toBeNull();
    expect(sheet([], { first: true, number: 1 }).get('.page-head').text()).toBe('Deck cards, sheet 1 · Print at 100% or Actual size');
  });

  it('has crop marks at the page edge (IKI-36-R2)', () => {
    expect(sheet([]).findAll('.crop').length).toBeGreaterThanOrEqual(8);
  });

  it('shows a deck card’s text, the word Ikigai and its number (IKI-36-R3)', () => {
    const card = sheet([{ kind: 'deck', text: 'Making music', number: 10 }]).get('.print-card');
    expect(card.get('.words').text()).toBe('Making music');
    expect(card.text()).toContain('Ikigai');
    expect(card.text()).toContain('10');
  });

  it('sets longer text in smaller type, down to the smallest step (IKI-36-R9)', () => {
    const cards = sheet([{ kind: 'deck', text: 'Making music', number: 1 }, { kind: 'deck', text: 'Keeping things running behind the scenes', number: 2 }, { kind: 'deck', text: 'x'.repeat(80), number: 3 }]);
    expect(cards.findAll('.words').map((p) => p.classes().find((c) => ['large', 'medium', 'small'].includes(c)))).toEqual(['large', 'medium', 'small']);
  });

  it('shows a prompt card’s question with its circle’s name and symbol, and room to write (IKI-36-R4)', () => {
    const card = sheet([{ kind: 'prompt', circle: 'good', text: 'What do people ask you for help with?' }], { kind: 'prompts' }).get('.print-card');
    expect(card.text()).toContain('What do people ask you for help with?');
    expect(card.text()).toContain('What you are good at');
    expect(card.find('svg').exists()).toBe(true);
    expect(card.findAll('.rule').length).toBeGreaterThanOrEqual(2);
    expect(card.classes()).toContain('good');
  });

  it('shows a blank card’s circle, the line About, and lines to write on (IKI-36-R5)', () => {
    const card = sheet([{ kind: 'blank', circle: 'needs' }], { kind: 'blanks' }).get('.print-card');
    expect(card.text()).toContain('What the world needs');
    expect(card.text()).toContain('About:');
    expect(card.findAll('.rule').length).toBeGreaterThanOrEqual(3);
    expect(card.classes()).toContain('needs');
  });

  it('prints a back for every card of a back sheet, with no text of the front (IKI-36-R8)', () => {
    const back = sheet([{ kind: 'deck', text: 'Making music', number: 10 }, { kind: 'blank', circle: 'love' }], { back: true });
    expect(back.get('.page-head').text()).toBe('Backs of deck cards, sheet 2');
    expect(back.findAll('.print-card.card-back')).toHaveLength(2);
    expect(back.text()).not.toContain('Making music');
  });
});

describe('the play mat', () => {
  it('has a name line, four numbered spaces with a tick box for each circle, and a key naming every region (IKI-37-R1, IKI-37-R2)', () => {
    const mat = mount(PlayMat, { global });
    expect(mat.text()).toContain('Name:');
    expect(mat.findAll('.corner')).toHaveLength(4);
    expect(mat.findAll('.corner')[2]!.text()).toContain('Card 3');
    expect(mat.findAll('.corner')[0]!.findAll('.tick')).toHaveLength(4);
    const names = mat.findAll('.key li').map((li) => li.text());
    expect(names).toHaveLength(15);
    for (const name of ['Passion', 'Mission', 'Profession', 'Vocation', 'Ikigai', 'Loved, skilled and needed', 'Skilled, needed and paid'])
      expect(names.some((line) => line.includes(name))).toBe(true);
    expect(mat.find('svg').exists()).toBe(true);
  });
});

describe('the score sheet', () => {
  it('has 8 rows and the point values in its headings (IKI-37-R5)', () => {
    const sheet = mount(ScoreSheet, { props: { table: 1, tables: 1 }, global });
    expect(sheet.findAll('thead th').map((th) => th.text())).toEqual(
      ['Player', 'Cards chosen 1 per circle', 'Funniest votes 2 per vote', 'Most accurate votes 2 per vote', 'Total']);
    expect(sheet.findAll('tbody tr')).toHaveLength(8);
  });

  it('has a strip for each player to write their Passion, Mission, Profession, Vocation and Ikigai (IKI-37-R6)', () => {
    const sheet = mount(ScoreSheet, { props: { table: 2, tables: 3 }, global });
    expect(sheet.findAll('.strip')).toHaveLength(8);
    expect(sheet.findAll('.strip')[0]!.findAll('.space').map((s) => s.text())).toEqual(['Passion', 'Mission', 'Profession', 'Vocation', 'Ikigai']);
    expect(sheet.get('h1').text()).toBe('Score sheet, table 2 of 3');
  });
});

describe('vote tokens', () => {
  it('are two for each player, one Funniest and one Most accurate (IKI-37-R8)', async () => {
    const wrapper = page();
    await field(wrapper, 'Players').setValue('6');
    const tokens = wrapper.findAll('.page.tokens .token').map((t) => t.text());
    expect(tokens).toHaveLength(12);
    expect(tokens.filter((t) => t === 'Funniest')).toHaveLength(6);
    expect(tokens.filter((t) => t === 'Most accurate')).toHaveLength(6);
    wrapper.unmount();
  });
});

describe('the rules sheet', () => {
  const rules = (players = 4) => mount(RulesSheet, { props: { players }, global });

  it('is two pages (IKI-38-R1)', () => {
    expect(rules().findAll('.page.rules')).toHaveLength(2);
  });

  it('lists what is needed (IKI-38-R2)', () => {
    const text = rules().text();
    for (const thing of ['the printed cards', 'a play mat for each player', 'the score sheet', 'a pen each', 'a timer']) expect(text).toContain(thing);
  });

  it('gives the seven steps of the game at the table (IKI-38-R3)', () => {
    expect(rules().findAll('.steps > li').map((li) => li.find('strong').text())).toEqual(['Set up', 'Write', 'Deliver', 'Build', 'Vote', 'Reveal', 'Score']);
  });

  it('says how many blank cards each player takes for each other player (IKI-38-R4)', () => {
    expect(rules(5).text()).toContain('With 5 players, take 3 blank cards for each other player.');
    const rows = rules().findAll('.allocation tbody tr').map((tr) => tr.findAll('td').map((td) => td.text()));
    expect(rows).toEqual([['3', '6', '12'], ['4', '4', '12'], ['5', '3', '12'], ['6', '3', '15'], ['7', '2', '12'], ['8', '2', '14']]);
  });

  it('gives the scoring with the worked example, which comes to 14 (IKI-38-R5)', () => {
    const text = rules().text();
    expect(text).toContain('1 point for each circle');
    expect(text).toContain('2 points for each token');
    expect(text).toContain('3 + 0 + 4 = 7');
    expect(text).toContain('1 + 6 + 0 = 7');
    expect(text).toContain('14 points');
  });

  it('has the other group sizes in a box (IKI-40-R24, IKI-40-R25)', () => {
    const box = rules().get('.sizes');
    expect(box.get('h2').text()).toBe('How many are playing?');
    expect(box.text()).toContain('2 players');
    expect(box.text()).toContain('9 to 16 players');
    expect(box.text()).toContain('tables of 4 to 6');
  });

  it('describes a solo game, names every region and has the note on tone (IKI-38-R6, IKI-38-R7, IKI-38-R8)', () => {
    const sheet = rules();
    expect(sheet.get('.solo').text()).toContain('On your own');
    expect(sheet.findAll('.regions li')).toHaveLength(15);
    expect(sheet.get('.tone').text()).toContain('kind or funny, never cruel');
    expect(sheet.get('.tone').text()).toContain('without explaining');
  });

  it('takes the wording it shares with the online game from the one messages module (IKI-38-R9)', () => {
    const text = rules().text();
    expect(text).toContain(messages.room.lobby.variants.Duo);
    expect(text).toContain(messages.room.lobby.variants.LargeGroup);
    expect(text).toContain(messages.circles.love);
  });
});
