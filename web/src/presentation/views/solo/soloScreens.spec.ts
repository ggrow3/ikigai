// Requirements: IKI-5-R5, IKI-5-R8, IKI-6-R3, IKI-6-R4, IKI-7-R2, IKI-7-R4, IKI-7-R5, IKI-7-R7, IKI-12-R3
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { sampleResults } from '@/application/queries/soloResults';
import FriendAnswerScreen from './FriendAnswerScreen.vue';
import FriendPassScreen from './FriendPassScreen.vue';
import FriendReviewScreen from './FriendReviewScreen.vue';
import ResultsScreen from './ResultsScreen.vue';
import SortingScreen from './SortingScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const none = { love: 0, good: 0, needs: 0, paid: 0 };
const table = (props: Record<string, unknown> = {}) => mount(SortingScreen, {
  props: { position: 4, total: 20, item: { kind: 'deck', text: 'Making music' }, keptIn: none, keptCards: 0, ...props },
  global: { plugins: [router] }, attachTo: document.body,
});
type Wrapper = ReturnType<typeof mount>;
const named = (wrapper: Wrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name);

describe('the table', () => {
  it('disables Undo last card while there is nothing to undo (IKI-6-R3)', () => {
    const wrapper = table();
    expect(named(wrapper, 'Undo last card')!.attributes('disabled')).toBeDefined();
    wrapper.unmount();
  });

  it('asks for an undo, an own card and a friend round', async () => {
    const wrapper = table({ canUndo: true });
    await named(wrapper, 'Undo last card')!.trigger('click');
    await named(wrapper, 'Write your own card')!.trigger('click');
    await named(wrapper, 'Friend round')!.trigger('click');
    expect(Object.keys(wrapper.emitted())).toEqual(expect.arrayContaining(['undo', 'writeOwn', 'friendRound']));
    wrapper.unmount();
  });

  it('offers Finish and see results while cards are left, as a link to the results (IKI-6-R4)', () => {
    const wrapper = table();
    expect(named(wrapper, 'Finish and see results')!.attributes('href')).toBe('/solo/results');
    wrapper.unmount();
    const finished = table({ item: null, position: 20 });
    expect(named(finished, 'Finish and see results')).toBeUndefined();
    expect(named(finished, 'See my ikigai')!.attributes('href')).toBe('/solo/results');
    finished.unmount();
  });

  it('shows a blank own card over the deck card without moving the count (IKI-5-R5)', async () => {
    const wrapper = table({ own: true });
    expect(wrapper.text()).toContain('Card 5 of 20');
    expect(wrapper.find('label').text()).toBe('Write a card of your own');
    expect(wrapper.text()).not.toContain('Making music');
    expect(named(wrapper, 'Write your own card')).toBeUndefined();
    await wrapper.find('input').setValue('Restoring old bikes');
    await wrapper.findAll('button[aria-pressed]')[1]!.trigger('click');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('keepOwn')).toEqual([['Restoring old bikes', ['good']]]);
    await named(wrapper, 'Cancel')!.trigger('click');
    expect(wrapper.emitted('cancelOwn')).toHaveLength(1);
    wrapper.unmount();
  });

  it('sends a prompt answer with its circles, and a deck card with its circles alone', async () => {
    const prompt = table({ item: { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' } });
    await prompt.find('input').setValue('My neighbours');
    await prompt.find('form').trigger('submit');
    expect(prompt.emitted('answer')).toEqual([['My neighbours', ['needs']]]);
    prompt.unmount();
    const deck = table();
    await deck.findAll('button[aria-pressed]')[0]!.trigger('click');
    await deck.find('form').trigger('submit');
    expect(deck.emitted('keep')).toEqual([[['love']]]);
    deck.unmount();
  });

  it('gives the focus to the heading when the deck is finished (IKI-12-R3)', async () => {
    const wrapper = table({ item: null, position: 20, keptCards: 3 });
    await new Promise((resolve) => setTimeout(resolve));
    expect(document.activeElement?.textContent).toBe('You kept 3 cards');
    wrapper.unmount();
  });
});

describe('the friend round screens', () => {
  it('say how many questions the friend will answer, with Start and Cancel (IKI-7-R1)', async () => {
    const wrapper = mount(FriendPassScreen, { props: { step: 'handover', count: 5 }, attachTo: document.body });
    expect(wrapper.text()).toContain('They will answer 5 short questions about you.');
    await named(wrapper, 'I am the friend, start')!.trigger('click');
    await named(wrapper, 'Cancel')!.trigger('click');
    expect(Object.keys(wrapper.emitted())).toEqual(expect.arrayContaining(['start', 'cancel']));
    wrapper.unmount();
  });

  it('show one question, how many are left and none of the player’s cards (IKI-7-R2)', async () => {
    const wrapper = mount(FriendAnswerScreen, { props: { question: 'What would you pay them to do?', left: 3 }, attachTo: document.body });
    await new Promise((resolve) => setTimeout(resolve));
    expect(wrapper.text()).toContain('Friend round · 3 questions left');
    expect(wrapper.find('label').text()).toBe('What would you pay them to do?');
    expect(document.activeElement).toBe(wrapper.find('input').element);
    expect(wrapper.find('[aria-pressed]').exists()).toBe(false);
    expect(named(wrapper, 'Add answer')!.attributes('disabled')).toBeDefined();
    await wrapper.find('input').setValue('Fix my bike');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('add')).toEqual([['Fix my bike']]);
    wrapper.unmount();
  });

  it('let the friend skip a question or finish and hand back (IKI-7-R4)', async () => {
    const wrapper = mount(FriendAnswerScreen, { props: { question: 'What would you pay them to do?', left: 1 } });
    expect(wrapper.text()).toContain('1 question left');
    await named(wrapper, 'Skip')!.trigger('click');
    await named(wrapper, 'Finish and hand back')!.trigger('click');
    expect(Object.keys(wrapper.emitted())).toEqual(expect.arrayContaining(['skip', 'finish']));
    expect(wrapper.emitted('add')).toBeUndefined();
  });

  it('empty the text field for the next question', async () => {
    const wrapper = mount(FriendAnswerScreen, { props: { question: 'First?', left: 2 } });
    await wrapper.find('input').setValue('Something');
    await wrapper.setProps({ question: 'Second?', left: 1 });
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('');
  });

  it('say how many cards the friend wrote when it is handed back (IKI-7-R5)', async () => {
    const wrapper = mount(FriendPassScreen, { props: { step: 'handback', count: 2 } });
    expect(wrapper.text()).toContain('Your friend wrote 2 cards about you.');
    await named(wrapper, 'Review their cards')!.trigger('click');
    expect(wrapper.emitted('review')).toHaveLength(1);
    expect(mount(FriendPassScreen, { props: { step: 'handback', count: 1 } }).text()).toContain('Your friend wrote 1 card about you.');
  });

  it('show a card to review with its question and that question’s circle on (IKI-7-R7)', async () => {
    const wrapper = mount(FriendReviewScreen, {
      props: { card: { text: 'Fixing my bike', prompt: 'What do you go to them for help with?', circle: 'good' }, left: 2 }, attachTo: document.body });
    expect(wrapper.text()).toContain('From your friend · 2 cards to review');
    expect(wrapper.text()).toContain('They were asked: “What do you go to them for help with?”');
    expect(wrapper.findAll('[aria-pressed="true"]').map((b) => b.find('.name').text())).toEqual(['What you are good at']);
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('keep')).toEqual([[['good']]]);
    await named(wrapper, 'Discard')!.trigger('click');
    expect(wrapper.emitted('discard')).toHaveLength(1);
    wrapper.unmount();
  });
});

describe('card text with markup', () => {
  it('is shown as the words typed, and makes no element (IKI-5-R8)', () => {
    const markup = '<img src=x onerror=alert(1)>';
    const wrapper = mount(ResultsScreen, { props: { results: sampleResults([{ text: markup, circles: ['love', 'good', 'needs', 'paid'], source: 'own' }]) } });
    expect(wrapper.find('.chosen').text()).toContain(markup);
    expect(wrapper.find('.summary').text()).toContain(markup);
    expect(wrapper.find('img').exists()).toBe(false);
  });
});
