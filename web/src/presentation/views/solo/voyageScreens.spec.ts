// Requirements: IKI-62-R1, IKI-62-R3, IKI-62-R4, IKI-62-R5, IKI-62-R6, IKI-62-R7, IKI-62-R8, IKI-62-R11, IKI-62-R12, IKI-62-R13,
// IKI-62-R14, IKI-62-R15, IKI-62-R16, IKI-62-R18, IKI-62-R19, IKI-62-R20, IKI-62-R22, IKI-62-R23, IKI-62-R24, IKI-62-R25,
// IKI-62-R26, IKI-62-R27, IKI-62-R28, IKI-62-R29, IKI-63-R9, IKI-63-R10
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { providePorts } from '@/application/ports';
import type { ArrivalView, DockView, IslandView } from '@/application/queries/voyage';
import { useSoloStore } from '@/application/stores/soloStore';
import type { SoloGame } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import ArrivalScreen from './ArrivalScreen.vue';
import CameBackScreen from './CameBackScreen.vue';
import DockScreen from './DockScreen.vue';
import IslandScreen from './IslandScreen.vue';
import SoloView from './SoloView.vue';
import StartScreen from './StartScreen.vue';

const button = (wrapper: VueWrapper, name: string) => wrapper.findAll('button').find((b) => b.text() === name);
const startsWith = (wrapper: VueWrapper, name: string) => wrapper.findAll('button').find((b) => b.text().startsWith(name));

const dock = (change: Partial<DockView> = {}): DockView => ({
  stage: 'dock',
  cards: [{ text: 'Making music', aboard: true }, { text: 'Leading a team', aboard: false }, { text: 'Fixing what is broken', aboard: false }],
  own: ['Restoring old bikes'], aboard: 2, least: 6, most: 12, full: false, canCastOff: false, ...change,
});
const island = (change: Partial<IslandView> = {}): IslandView => ({
  stage: 'island', island: 1, islands: 4, circle: 'love', card: { text: 'Making music', own: false }, position: 2, total: 12, inCircle: 1,
  canUndo: true, remark: null, last: false, ...change,
});

describe('the start screen', () => {
  it('offers the voyage as its main button, and Quick and Full under "Classic sort" (IKI-62-R1)', async () => {
    const wrapper = mount(StartScreen, { props: { savedCards: null }, attachTo: document.body });
    await nextTick();
    await nextTick();
    const sail = startsWith(wrapper, 'Set sail')!;
    expect(sail.classes()).toContain('primary');
    expect(document.activeElement).toBe(sail.element);
    expect(wrapper.find('h2').text()).toBe('Classic sort');
    for (const name of ['Quick game', 'Full game']) expect(startsWith(wrapper, name)!.classes()).not.toContain('primary');

    await sail.trigger('click');
    await startsWith(wrapper, 'Quick game')!.trigger('click');
    await startsWith(wrapper, 'Full game')!.trigger('click');
    expect(wrapper.emitted('sail')).toHaveLength(1);
    expect(wrapper.emitted('start')).toEqual([['quick'], ['full']]);
    wrapper.unmount();
  });

  it('says what a voyage is (IKI-2-R1)', () => {
    expect(mount(StartScreen, { props: { savedCards: null } }).text()).toContain('four islands');
  });

  it('names its Continue button for a voyage that has not arrived (IKI-62-R3)', () => {
    expect(startsWith(mount(StartScreen, { props: { savedCards: 0, aboard: 9 } }), 'Continue')!.text()).toBe('Continue your voyage (9 cards aboard)');
    expect(startsWith(mount(StartScreen, { props: { savedCards: 0, aboard: 1 } }), 'Continue')!.text()).toBe('Continue your voyage (1 card aboard)');
    expect(startsWith(mount(StartScreen, { props: { savedCards: 5 } }), 'Continue')!.text()).toBe('Continue your game (5 cards kept)');
    expect(startsWith(mount(StartScreen, { props: { savedCards: 5, aboard: null } }), 'Continue')!.text()).toBe('Continue your game (5 cards kept)');
  });
});

describe('the dock', () => {
  it('shows every card of the dock as a button that says whether the card is aboard (IKI-62-R4)', async () => {
    const wrapper = mount(DockScreen, { props: { dock: dock() } });
    expect(wrapper.find('h1').text()).toBe('The dock');
    const cards = wrapper.findAll('[role="group"][aria-label="Cards on the dock"] button');
    expect(cards.map((card) => [card.find('.words').text(), card.attributes('aria-pressed')])).toEqual([
      ['Making music', 'true'], ['Leading a team', 'false'], ['Fixing what is broken', 'false'],
    ]);
    await cards[1]!.trigger('click');
    await cards[0]!.trigger('click');
    expect(wrapper.emitted('take')).toEqual([['Leading a team']]);
    expect(wrapper.emitted('ashore')).toEqual([['Making music']]);
  });

  it('lets the player write a card of their own (IKI-62-R5)', async () => {
    const wrapper = mount(DockScreen, { props: { dock: dock() } });
    expect(button(wrapper, 'Take it aboard')!.attributes('disabled')).toBeDefined();
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('write')).toBeUndefined();

    await wrapper.find('input[type="text"]').setValue('Darning socks');
    expect(button(wrapper, 'Take it aboard')!.attributes('disabled')).toBeUndefined();
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('write')).toEqual([['Darning socks']]);
    expect(wrapper.find('input[type="text"]').attributes('maxlength')).toBe('80');
  });

  it('empties the field once the card is aboard', async () => {
    const wrapper = mount(DockScreen, { props: { dock: dock() } });
    await wrapper.find('input[type="text"]').setValue('Darning socks');
    await wrapper.setProps({ dock: dock({ own: ['Restoring old bikes', 'Darning socks'], aboard: 3 }) });
    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('');
  });

  it('shows a question as an idea, as the label of the field (IKI-62-R6)', async () => {
    const wrapper = mount(DockScreen, { props: { dock: dock() } });
    expect(wrapper.find('label').text()).toBe('Write a card of your own');
    await button(wrapper, 'Show me a question')!.trigger('click');
    expect(wrapper.emitted('idea')).toHaveLength(1);
    await wrapper.setProps({ idea: 'What do you lose track of time doing?' });
    expect(wrapper.find('label').text()).toBe('What do you lose track of time doing?');
    expect(wrapper.find('label').attributes('for')).toBe(wrapper.find('input[type="text"]').attributes('id'));
  });

  it('lists the player’s own cards, each with a way to put it ashore (IKI-62-R4)', async () => {
    const wrapper = mount(DockScreen, { props: { dock: dock() } });
    const own = wrapper.find('ul[aria-label="Your own cards aboard"]');
    expect(own.text()).toContain('Restoring old bikes');
    await own.find('button[aria-label="Put “Restoring old bikes” ashore"]').trigger('click');
    expect(wrapper.emitted('ashore')).toEqual([['Restoring old bikes']]);
    expect(mount(DockScreen, { props: { dock: dock({ own: [] }) } }).find('ul[aria-label="Your own cards aboard"]').exists()).toBe(false);
  });

  it('says how many are aboard and how many more are needed, and holds Cast off until then (IKI-62-R8)', async () => {
    const few = mount(DockScreen, { props: { dock: dock() } });
    expect(few.get('[role="status"]').text()).toBe('2 cards aboard. Take 4 more cards aboard to cast off.');
    expect(button(few, 'Cast off')!.attributes('disabled')).toBeDefined();
    expect(mount(DockScreen, { props: { dock: dock({ aboard: 5 }) } }).get('[role="status"]').text()).toBe('5 cards aboard. Take 1 more card aboard to cast off.');

    const enough = mount(DockScreen, { props: { dock: dock({ aboard: 6, canCastOff: true }) } });
    expect(enough.get('[role="status"]').text()).toBe('6 cards aboard. You can cast off, or take more aboard.');
    expect(button(enough, 'Cast off')!.classes()).toContain('primary');
    await button(enough, 'Cast off')!.trigger('click');
    expect(enough.emitted('castOff')).toHaveLength(1);
  });

  it('says when the ship is full (IKI-62-R7)', () => {
    const full = mount(DockScreen, { props: { dock: dock({ aboard: 12, canCastOff: true, full: true }) } });
    expect(full.get('[role="status"]').text()).toBe('12 cards aboard. The ship is full. Put a card ashore to take another.');
  });

  it('shows no thread on a card (IKI-62-R25)', () => {
    const text = mount(DockScreen, { props: { dock: dock() } }).text();
    for (const thread of ['telling and showing', 'leading and persuading', 'making and mending']) expect(text).not.toContain(thread);
  });
});

describe('an island', () => {
  it('shows its circle, its one question and one card (IKI-62-R11)', () => {
    const wrapper = mount(IslandScreen, { props: { island: island() } });
    expect(wrapper.find('h1').text()).toBe('Island 1 of 4: What you love');
    expect(wrapper.find('.question').text()).toBe('Would you happily spend a free day on this?');
    expect(wrapper.find('h2').text()).toBe('Making music');
    expect(wrapper.text()).toContain('Card 3 of 12');
    expect(wrapper.find('.count').text()).toBe('1 in');
  });

  it.each([
    ['good', 'Would a friend ask you for help with this?'],
    ['needs', 'Does the world need more of this?'],
    ['paid', 'Could this earn you money, now or with practice?'],
  ] as const)('asks the question of the circle %s', (circle, question) => {
    expect(mount(IslandScreen, { props: { island: island({ circle }) } }).find('.question').text()).toBe(question);
  });

  it('shows nothing of the other circles (IKI-62-R14)', () => {
    const text = mount(IslandScreen, { props: { island: island({ island: 2, circle: 'good' }) } }).text();
    for (const other of ['What you love', 'What the world needs', 'What you can be paid for']) expect(text).not.toContain(other);
  });

  it('takes the card in or leaves it out by a button, and one decision does not wait for another (IKI-62-R12, IKI-62-R13, IKI-63-R9)', async () => {
    const wrapper = mount(IslandScreen, { props: { island: island() } });
    expect(button(wrapper, 'In')!.classes()).toContain('primary');
    await button(wrapper, 'In')!.trigger('click');
    await button(wrapper, 'In')!.trigger('click');
    await button(wrapper, 'Not this one')!.trigger('click');
    expect(wrapper.emitted('decide')).toEqual([[true], [true], [false]]);
  });

  it('takes Enter as In and Backspace as Not this one (IKI-62-R12, IKI-62-R13, IKI-63-R10)', () => {
    const wrapper = mount(IslandScreen, { props: { island: island() }, attachTo: document.body });
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    expect(wrapper.emitted('decide')).toEqual([[true], [false]]);

    // Enter on a button presses that button, and a key with Ctrl is the browser's.
    button(wrapper, 'Undo')!.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    expect(wrapper.emitted('decide')).toHaveLength(2);

    // The keys are the screen's only while it is shown.
    const removed = vi.spyOn(document, 'removeEventListener');
    wrapper.unmount();
    expect(removed).toHaveBeenCalledWith('keydown', expect.any(Function));
    removed.mockRestore();
  });

  it('takes a card dropped in the circle as In, and puts a card dropped elsewhere back (IKI-62-R12, IKI-63-R10)', async () => {
    const wrapper = mount(IslandScreen, { props: { island: island() }, attachTo: document.body });
    const circle = wrapper.find('.circle').element;
    circle.getBoundingClientRect = () => ({ left: 100, top: 0, right: 300, bottom: 200, width: 200, height: 200, x: 100, y: 0, toJSON: () => ({}) });
    const card = wrapper.find('.card');

    await card.trigger('pointerdown', { pointerId: 1, clientX: 200, clientY: 400, button: 0 });
    await card.trigger('pointermove', { pointerId: 1, clientX: 200, clientY: 120 });
    expect(wrapper.find('.circle').classes()).toContain('over');
    await card.trigger('pointerup', { pointerId: 1, clientX: 200, clientY: 120 });
    expect(wrapper.emitted('decide')).toEqual([[true]]);

    await card.trigger('pointerdown', { pointerId: 1, clientX: 200, clientY: 400, button: 0 });
    await card.trigger('pointermove', { pointerId: 1, clientX: 600, clientY: 500 });
    expect(wrapper.find('.circle').classes()).not.toContain('over');
    await card.trigger('pointerup', { pointerId: 1, clientX: 600, clientY: 500 });
    expect(wrapper.emitted('decide')).toHaveLength(1);
    wrapper.unmount();
  });

  it('offers Undo only when there is a decision to take back (IKI-62-R15)', async () => {
    const wrapper = mount(IslandScreen, { props: { island: island() } });
    await button(wrapper, 'Undo')!.trigger('click');
    expect(wrapper.emitted('undo')).toHaveLength(1);
    expect(button(mount(IslandScreen, { props: { island: island({ canUndo: false, position: 0 }) } }), 'Undo')!.attributes('disabled')).toBeDefined();
  });

  it('says at its end how many cards went in and the first of them, and offers to sail on (IKI-62-R16, IKI-62-R26)', async () => {
    const remark = { circle: 'love', wentIn: 9, of: 12, first: 'Making music', thread: null } as const;
    const wrapper = mount(IslandScreen, { props: { island: island({ card: null, position: 12, inCircle: 9, remark }) } });
    expect(wrapper.find('h2').text()).toBe('9 of your 12 cards went in.');
    expect(wrapper.text()).toContain('The first was “Making music”.');
    expect(button(wrapper, 'In')).toBeUndefined();
    expect(button(wrapper, 'Sail on')!.classes()).toContain('primary');
    await button(wrapper, 'Sail on')!.trigger('click');
    expect(wrapper.emitted('sailOn')).toHaveLength(1);
    // The last decision can still be taken back.
    expect(button(wrapper, 'Undo')!.attributes('disabled')).toBeUndefined();
  });

  it('names the thread that 3 or more of them share, in place of the first card (IKI-62-R26)', () => {
    const remark = { circle: 'love', wentIn: 9, of: 12, first: 'Making music', thread: { thread: 'making', count: 3 } } as const;
    const text = mount(IslandScreen, { props: { island: island({ card: null, position: 12, inCircle: 9, remark }) } }).text();
    expect(text).toContain('3 of the 9 are about making and mending.');
    expect(text).not.toContain('The first was');
  });

  it('says when no card or one card went in (IKI-62-R26)', () => {
    const none = { circle: 'love', wentIn: 0, of: 12, first: null, thread: null } as const;
    expect(mount(IslandScreen, { props: { island: island({ card: null, position: 12, inCircle: 0, remark: none }) } }).find('h2').text()).toBe('None of your 12 cards went in.');
    const one = { circle: 'love', wentIn: 1, of: 12, first: 'Making music', thread: null } as const;
    const wrapper = mount(IslandScreen, { props: { island: island({ card: null, position: 12, inCircle: 1, remark: one }) } });
    expect(wrapper.find('h2').text()).toBe('1 of your 12 cards went in.');
    expect(wrapper.text()).toContain('It was “Making music”.');
  });

  it('offers to see where the cards meet after the last island (IKI-62-R16)', () => {
    const remark = { circle: 'paid', wentIn: 2, of: 12, first: 'Making music', thread: null } as const;
    const wrapper = mount(IslandScreen, { props: { island: island({ island: 4, circle: 'paid', card: null, position: 12, inCircle: 2, remark, last: true }) } });
    expect(button(wrapper, 'See where they meet')).toBeDefined();
    expect(button(wrapper, 'Sail on')).toBeUndefined();
  });
});

describe('the card that came back', () => {
  const show = () => mount(CameBackScreen, { props: { card: 'Telling stories', circles: ['love', 'good', 'needs'] } });

  it('is shown with the offer to take it aboard or let it go (IKI-62-R18, IKI-62-R20)', async () => {
    const wrapper = show();
    expect(wrapper.find('h2').text()).toBe('Telling stories');
    expect(button(wrapper, 'Take it aboard')!.classes()).toContain('primary');
    await button(wrapper, 'Let it go')!.trigger('click');
    expect(wrapper.emitted('letGo')).toHaveLength(1);
  });

  it('asks the questions of the three islands visited at once (IKI-62-R19)', () => {
    const labels = show().findAll('label').map((label) => label.text());
    expect(labels).toHaveLength(3);
    expect(labels[0]).toContain('Would you happily spend a free day on this?');
    expect(labels[1]).toContain('Would a friend ask you for help with this?');
    expect(labels[2]).toContain('Does the world need more of this?');
    expect(show().text()).not.toContain('Could this earn you money');
  });

  it('is taken aboard in the circles ticked (IKI-62-R19)', async () => {
    const wrapper = show();
    const boxes = wrapper.findAll('input[type="checkbox"]');
    await boxes[2]!.setValue(true);
    await boxes[0]!.setValue(true);
    await button(wrapper, 'Take it aboard')!.trigger('click');
    expect(wrapper.emitted('take')).toEqual([[['love', 'needs']]]);
  });

  it('may be taken aboard with no circle ticked', async () => {
    const wrapper = show();
    await button(wrapper, 'Take it aboard')!.trigger('click');
    expect(wrapper.emitted('take')).toEqual([[[]]]);
  });
});

describe('the arrival', () => {
  const region = (key: string) => ({ region: { key } });
  const arrival = (change: Partial<ArrivalView['logbook']> = {}, cards = [region('love+good+needs+paid'), region('love'), region('love')]): ArrivalView => ({
    stage: 'arrived', cards, kept: cards.length,
    logbook: { remarks: [], left: ['Leading a team', 'Negotiating a fair deal'], leftThread: null, ...change },
  });

  it('shows the diagram with the number of cards in each region, the logbook and the cards left on the dock (IKI-62-R22)', () => {
    const wrapper = mount(ArrivalScreen, { props: { arrival: arrival() } });
    expect(wrapper.find('h1').text()).toBe('You have arrived');
    expect(wrapper.find('[aria-label="Ikigai: 1 card"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="What you love: 2 cards"]').exists()).toBe(true);
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual(['The logbook', 'Left on the dock']);
    expect(wrapper.findAll('.left li').map((li) => li.text())).toEqual(['Leading a team', 'Negotiating a fair deal']);
  });

  it('says each remark as a plain sentence about the player’s own choices (IKI-62-R24, IKI-62-R27)', () => {
    const remarks: ArrivalView['logbook']['remarks'] = [
      { kind: 'centre', cards: ['Making music', 'Telling stories'] },
      { kind: 'neverTogether', first: 'love', second: 'paid' },
      { kind: 'alwaysTogether', first: 'good', second: 'needs' },
      { kind: 'thread', thread: 'making', count: 3, of: 12 },
    ];
    expect(mount(ArrivalScreen, { props: { arrival: arrival({ remarks }) } }).findAll('.logbook li').map((li) => li.text())).toEqual([
      '2 cards went into all four circles. You said yes to each four times, at four islands.',
      'Nothing you love is something you can be paid for.',
      'Everything you are good at is something the world needs.',
      '3 of your 12 cards are about making and mending.',
    ]);
  });

  it('says the other remarks too (IKI-62-R27)', () => {
    const remarks: ArrivalView['logbook']['remarks'] = [
      { kind: 'nearest', card: 'Making music', missed: 'needs' },
      { kind: 'nowhere', cards: ['Leading a team', 'Telling stories'] },
      { kind: 'fullest', fullest: 'love', most: 9, emptiest: 'paid', least: 1 },
    ];
    expect(mount(ArrivalScreen, { props: { arrival: arrival({ remarks }) } }).findAll('.logbook li').map((li) => li.text())).toEqual([
      'No card went into all four circles. “Making music” came nearest: it missed only “What the world needs”.',
      '2 cards sailed all the way and went into no circle: “Leading a team” and “Telling stories”.',
      'Your fullest circle is “What you love”, with 9 cards. Your emptiest is “What you can be paid for”, with 1 card.',
    ]);
    const single: ArrivalView['logbook']['remarks'] = [
      { kind: 'centre', cards: ['Making music'] }, { kind: 'nowhere', cards: ['Leading a team'] }, { kind: 'fullest', fullest: 'good', most: 2, emptiest: 'love', least: 0 },
    ];
    expect(mount(ArrivalScreen, { props: { arrival: arrival({ remarks: single }) } }).findAll('.logbook li').map((li) => li.text())).toEqual([
      '1 card went into all four circles: “Making music”. You said yes to it four times, at four islands.',
      '“Leading a team” sailed all the way and went into no circle.',
      'Your fullest circle is “What you are good at”, with 2 cards. Your emptiest is “What you love”, with none.',
    ]);
  });

  it('says so when nothing stood out', () => {
    const wrapper = mount(ArrivalScreen, { props: { arrival: arrival() } });
    expect(wrapper.find('.logbook li').exists()).toBe(false);
    expect(wrapper.text()).toContain('Nothing stood out on this voyage.');
  });

  it('says when every card of a thread was left on the dock (IKI-62-R28)', () => {
    const leftThread = { thread: 'leading', cards: ['Leading a team', 'Negotiating a fair deal'] } as const;
    expect(mount(ArrivalScreen, { props: { arrival: arrival({ leftThread }) } }).text()).toContain('You left every card about leading and persuading on the dock.');
    expect(mount(ArrivalScreen, { props: { arrival: arrival() } }).text()).not.toContain('You left every card');
  });

  it('opens the results from its main button, and from a region of the diagram (IKI-62-R23)', async () => {
    const wrapper = mount(ArrivalScreen, { props: { arrival: arrival() } });
    expect(button(wrapper, 'Explore my ikigai')!.classes()).toContain('primary');
    await button(wrapper, 'Explore my ikigai')!.trigger('click');
    await wrapper.find('[aria-label="Ikigai: 1 card"]').trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('explore')).toHaveLength(2);
  });
});

describe('a voyage played on the screens', () => {
  let saved: SoloGame | null;
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });

  beforeEach(async () => {
    setActivePinia(createPinia());
    saved = null;
    providePorts({ soloGames: { load: () => saved, save: (game) => { saved = game; }, remove: () => { saved = null; } }, random: seeded(6) });
    await router.push('/solo');
  });
  const open = () => mount(SoloView, { global: { plugins: [router] }, attachTo: document.body });
  const voyage = () => useSoloStore().game!.voyage!;
  const click = async (wrapper: VueWrapper, name: string) => {
    await (button(wrapper, name) ?? startsWith(wrapper, name))!.trigger('click');
    await flushPromises();
  };

  it('goes from the start screen to the dock, the islands, the card that came back and the arrival (IKI-62-R1 to IKI-62-R22)', async () => {
    const wrapper = open();
    await click(wrapper, 'Set sail');
    expect(wrapper.find('h1').text()).toBe('The dock');

    const cards = wrapper.findAll('[role="group"][aria-label="Cards on the dock"] button');
    expect(cards).toHaveLength(20);
    for (const card of cards.slice(0, 6)) await card.trigger('click');
    expect(wrapper.get('[role="status"]').text()).toContain('6 cards aboard');
    await click(wrapper, 'Cast off');

    for (const name of ['What you love', 'What you are good at', 'What the world needs']) {
      expect(wrapper.find('h1').text()).toContain(name);
      for (let card = 0; card < 6; card++) await click(wrapper, card % 2 === 0 ? 'In' : 'Not this one');
      expect(wrapper.find('h2').text()).toBe('3 of your 6 cards went in.');
      await click(wrapper, 'Sail on');
    }

    const back = voyage().back!;
    expect(wrapper.find('h2').text()).toBe(back);
    await click(wrapper, 'Let it go');

    expect(wrapper.find('h1').text()).toBe('Island 4 of 4: What you can be paid for');
    for (let card = 0; card < 6; card++) await click(wrapper, 'In');
    await click(wrapper, 'See where they meet');

    expect(wrapper.find('h1').text()).toBe('You have arrived');
    expect(useSoloStore().game!.cards).toHaveLength(6);
    expect(wrapper.findAll('.left li').map((li) => li.text())).toContain(back);
    wrapper.unmount();
  });

  it('comes back to the same card after a reload, from "Continue your voyage" (IKI-62-R3, IKI-62-R29)', async () => {
    const first = open();
    await click(first, 'Set sail');
    for (const card of first.findAll('[role="group"][aria-label="Cards on the dock"] button').slice(0, 7)) await card.trigger('click');
    await click(first, 'Cast off');
    await click(first, 'In');
    await click(first, 'Not this one');
    const card = first.find('h2').text();
    first.unmount();

    // A reload: the store is empty and the saved game is read again.
    setActivePinia(createPinia());
    const again = open();
    expect(startsWith(again, 'Continue')!.text()).toBe('Continue your voyage (7 cards aboard)');
    await click(again, 'Continue');
    expect(again.find('h1').text()).toBe('Island 1 of 4: What you love');
    expect(again.find('h2').text()).toBe(card);
    expect(again.text()).toContain('Card 3 of 7');
    again.unmount();
  });

  it('still starts a Quick game from "Classic sort" (IKI-2-R4)', async () => {
    const wrapper = open();
    await click(wrapper, 'Quick game');
    expect(useSoloStore().game!.mode).toBe('quick');
    expect(wrapper.text()).toContain('of 20');
    wrapper.unmount();
  });
});
