// Requirements: IKI-54-R3, IKI-54-R5, IKI-54-R7, IKI-54-R11, IKI-54-R12
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { sampleFinalCut } from '@/application/queries/finalCut';
import FinalCutScreen from './FinalCutScreen.vue';
import SortingScreen from './SortingScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const none = { love: 0, good: 0, needs: 0, paid: 0 };
const table = (props: Record<string, unknown> = {}) => mount(SortingScreen, {
  props: { position: 4, total: 20, item: { kind: 'deck', text: 'Making music' }, keptIn: none, keptCards: 0, ...props },
  global: { plugins: [router] }, attachTo: document.body,
});
type Wrapper = ReturnType<typeof mount>;
const named = (wrapper: Wrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name);
const pressed = (wrapper: Wrapper) => wrapper.findAll('button[aria-pressed]');

describe('a duel on the table', () => {
  const duel = () => table({ duel: ['Making music', 'Fixing what is broken'] });

  it('shows both cards under "Which one is more you?", with no circle toggles and no Discard (IKI-54-R3)', () => {
    const wrapper = duel();
    expect(wrapper.find('h2').text()).toBe('Which one is more you?');
    expect(named(wrapper, 'Making music')).toBeDefined();
    expect(named(wrapper, 'Fixing what is broken')).toBeDefined();
    expect(pressed(wrapper)).toHaveLength(0);
    expect(named(wrapper, 'Discard')).toBeUndefined();
    expect(named(wrapper, 'Keep card')).toBeUndefined();
    wrapper.unmount();
  });

  it('counts as two cards (IKI-54-R5)', () => {
    const wrapper = duel();
    expect(wrapper.text()).toContain('Cards 5 and 6 of 20');
    wrapper.unmount();
  });

  it('asks for the card that was chosen', async () => {
    const wrapper = duel();
    await named(wrapper, 'Fixing what is broken')!.trigger('click');
    await named(wrapper, 'Making music')!.trigger('click');
    expect(wrapper.emitted('choose')).toEqual([[1], [0]]);
    wrapper.unmount();
  });

  it('gives the question the focus (IKI-12-R3)', async () => {
    const wrapper = duel();
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    expect(document.activeElement?.textContent).toBe('Which one is more you?');
    wrapper.unmount();
  });

  it('still offers Undo and an own card', () => {
    const wrapper = table({ duel: ['Making music', 'Fixing what is broken'], canUndo: true });
    expect(named(wrapper, 'Undo last card')!.attributes('disabled')).toBeUndefined();
    expect(named(wrapper, 'Write your own card')).toBeDefined();
    wrapper.unmount();
  });
});

describe('a second look on the table', () => {
  it('shows the card under "A second look. Are you sure?", to be kept or discarded (IKI-54-R7)', async () => {
    const wrapper = table({ position: 20, secondLook: true });
    expect(wrapper.text()).toContain('A second look. Are you sure?');
    expect(wrapper.find('h2').text()).toBe('Making music');
    expect(wrapper.text()).toContain('All 20 cards dealt');
    expect(wrapper.text()).not.toContain('Deck finished');
    await named(wrapper, 'Discard')!.trigger('click');
    expect(wrapper.emitted('discard')).toHaveLength(1);
    await pressed(wrapper)[0]!.trigger('click');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('keep')).toEqual([[['love']]]);
    wrapper.unmount();
  });
});

describe('the final cut', () => {
  const cut = () => mount(FinalCutScreen, {
    props: { cut: sampleFinalCut(['Teaching', 'Cooking', 'Fixing', 'Music', 'Walking']) },
    global: { plugins: [router] }, attachTo: document.body,
  });
  const stay = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.attributes('aria-label') === `Stays: ${text}`)!;
  const least = (wrapper: Wrapper, card: number, circle: string) => wrapper.find(`input[name="least-${card}"][value="${circle}"]`);

  it('lists every card in all four circles, each with a Stays toggle and a choice of the circle it fits least (IKI-54-R11)', () => {
    const wrapper = cut();
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual(['Teaching', 'Cooking', 'Fixing', 'Music', 'Walking']);
    expect(pressed(wrapper)).toHaveLength(5);
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(20);
    expect(wrapper.text()).toContain('5 cards landed in all four circles');
    wrapper.unmount();
  });

  it('disables See my ikigai and says what is missing until 3 stay and each other card has a circle (IKI-54-R12)', async () => {
    const wrapper = cut();
    const confirm = () => named(wrapper, 'See my ikigai')!;
    expect(confirm().attributes('disabled')).toBeDefined();
    expect(wrapper.find('[role="status"]').text()).toBe('Choose 3 cards to stay. You have chosen 0.');

    for (const text of ['Teaching', 'Cooking', 'Fixing']) await stay(wrapper, text).trigger('click');
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(8);
    expect(confirm().attributes('disabled')).toBeDefined();
    expect(wrapper.find('[role="status"]').text()).toBe('For each card that does not stay, choose the circle it fits least.');

    await least(wrapper, 4, 'paid').setValue();
    expect(confirm().attributes('disabled')).toBeDefined();
    await least(wrapper, 5, 'needs').setValue();
    expect(confirm().attributes('disabled')).toBeUndefined();
    expect(wrapper.find('[role="status"]').text()).toBe('');

    await confirm().trigger('click');
    expect(wrapper.emitted('confirm')).toEqual([[[1, 2, 3], { 4: 'paid', 5: 'needs' }]]);
    wrapper.unmount();
  });

  it('does not let a fourth card stay pass (IKI-54-R12)', async () => {
    const wrapper = cut();
    for (const text of ['Teaching', 'Cooking', 'Fixing', 'Music']) await stay(wrapper, text).trigger('click');
    await least(wrapper, 5, 'needs').setValue();
    expect(named(wrapper, 'See my ikigai')!.attributes('disabled')).toBeDefined();
    expect(wrapper.find('[role="status"]').text()).toBe('Choose 3 cards to stay. You have chosen 4.');
    wrapper.unmount();
  });

  it('forgets the circle of a card that is then marked to stay', async () => {
    const wrapper = cut();
    await least(wrapper, 1, 'paid').setValue();
    for (const text of ['Teaching', 'Cooking', 'Fixing']) await stay(wrapper, text).trigger('click');
    await least(wrapper, 4, 'love').setValue();
    await least(wrapper, 5, 'good').setValue();
    await named(wrapper, 'See my ikigai')!.trigger('click');
    expect(wrapper.emitted('confirm')).toEqual([[[1, 2, 3], { 4: 'love', 5: 'good' }]]);
    wrapper.unmount();
  });

  it('offers the way back to the cards', async () => {
    const wrapper = cut();
    await named(wrapper, 'Back to the cards')!.trigger('click');
    expect(wrapper.emitted('back')).toHaveLength(1);
    wrapper.unmount();
  });
});
