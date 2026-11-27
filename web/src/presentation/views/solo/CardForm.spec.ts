// Requirements: IKI-5-R1, IKI-5-R2, IKI-5-R5, IKI-7-R7, IKI-12-R1, IKI-12-R2, IKI-12-R3, IKI-12-R4
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import CardForm from './CardForm.vue';

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

const deckCard = () => (wrapper = mount(CardForm, { props: { kicker: 'From the deck', title: 'Making music' }, attachTo: document.body }));
const promptCard = () => (wrapper = mount(CardForm, {
  props: { kicker: 'What you love', kickerCircle: 'love', title: 'What do you lose track of time doing?', placeholder: 'A few words', preselected: 'love', discardLabel: 'Skip' },
  attachTo: document.body,
}));
const ownCard = () => (wrapper = mount(CardForm, { props: { kicker: 'Your own card', title: 'Write a card of your own', placeholder: 'For example', discardLabel: 'Cancel' }, attachTo: document.body }));

const press = (key: string, on: Element = document.body, more: KeyboardEventInit = {}) =>
  on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
const pressed = () => wrapper.findAll('[aria-pressed="true"]').map((b) => b.find('.name').text());
const keep = () => wrapper.find('button[type="submit"]');
const hint = () => wrapper.find('[role="status"]').text();

describe('a deck card', () => {
  it('starts with every circle off, Keep disabled and the heading focused (IKI-12-R3)', () => {
    deckCard();
    expect(pressed()).toEqual([]);
    expect(keep().attributes('disabled')).toBeDefined();
    expect(hint()).toBe('Choose at least one circle, or discard.');
    expect(document.activeElement).toBe(wrapper.find('h2').element);
    expect(wrapper.find('input').exists()).toBe(false);
  });

  it('keeps a card in love and paid when 1, 4 and Enter are pressed (IKI-12-R1)', async () => {
    deckCard();
    press('1');
    press('4');
    await wrapper.vm.$nextTick();
    expect(pressed()).toEqual(['What you love', 'What you can be paid for']);
    press('Enter');
    expect(wrapper.emitted('keep')).toEqual([[['love', 'paid'], '']]);
  });

  it('switches a circle off again on the same key (IKI-12-R1, IKI-12-R4)', async () => {
    deckCard();
    press('2');
    press('3');
    press('2');
    await wrapper.vm.$nextTick();
    expect(pressed()).toEqual(['What the world needs']);
  });

  it('discards on Backspace (IKI-12-R1)', () => {
    deckCard();
    press('Backspace');
    expect(wrapper.emitted('discard')).toHaveLength(1);
  });

  it('does not keep on Enter with no circle chosen, or when Enter is pressed on a button', async () => {
    deckCard();
    press('Enter');
    expect(wrapper.emitted('keep')).toBeUndefined();
    press('1');
    await wrapper.vm.$nextTick();
    press('Enter', wrapper.findAll('button[aria-pressed]')[1]!.element);
    expect(wrapper.emitted('keep')).toBeUndefined();
  });

  it('leaves other keys and key combinations alone (IKI-12-R1)', async () => {
    deckCard();
    press('5');
    press('a');
    press('1', document.body, { ctrlKey: true });
    await wrapper.vm.$nextTick();
    expect(pressed()).toEqual([]);
    expect(wrapper.emitted()).toEqual({});
  });

  it('stops listening for keys once it is gone', () => {
    deckCard();
    const emitted = wrapper.emitted();
    wrapper.unmount();
    press('Backspace');
    expect(emitted.discard).toBeUndefined();
    deckCard();
  });
});

describe('a prompt card', () => {
  it('shows the question as the label of a focused text field, with the prompt’s circle on (IKI-5-R1, IKI-12-R3)', () => {
    promptCard();
    const input = wrapper.find('input');
    expect(wrapper.find(`label[for="${input.attributes('id')}"]`).text()).toBe('What do you lose track of time doing?');
    expect(document.activeElement).toBe(input.element);
    expect(input.attributes('maxlength')).toBe('80');
    expect(pressed()).toEqual(['What you love']);
  });

  it('lets the prompt’s circle be turned off (IKI-5-R1)', async () => {
    promptCard();
    await wrapper.find('[aria-pressed="true"]').trigger('click');
    expect(pressed()).toEqual([]);
  });

  it('disables Keep and says what is missing: the words first, then a circle (IKI-5-R2)', async () => {
    promptCard();
    expect(keep().attributes('disabled')).toBeDefined();
    expect(hint()).toBe('Write a few words to make this card.');
    await wrapper.find('input').setValue('   ');
    expect(hint()).toBe('Write a few words to make this card.');
    await wrapper.find('input').setValue('Gardening');
    expect(keep().attributes('disabled')).toBeUndefined();
    expect(hint()).toBe('');
    await wrapper.find('[aria-pressed="true"]').trigger('click');
    expect(keep().attributes('disabled')).toBeDefined();
    expect(hint()).toBe('Choose at least one circle, or skip.');
  });

  it('does not act on 1 to 4 or Backspace while the text field has the focus (IKI-12-R2)', async () => {
    promptCard();
    const input = wrapper.find('input').element;
    press('2', input);
    press('Backspace', input);
    await wrapper.vm.$nextTick();
    expect(pressed()).toEqual(['What you love']);
    expect(wrapper.emitted('discard')).toBeUndefined();
  });

  it('keeps the card with the answer when the form is sent, as Enter in the text field does (IKI-12-R2)', async () => {
    promptCard();
    await wrapper.find('input').setValue('  growing   veg ');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('keep')).toEqual([[['love'], '  growing   veg ']]);
  });

  it('skips with its own button', async () => {
    promptCard();
    await wrapper.findAll('button').find((b) => b.text() === 'Skip')!.trigger('click');
    expect(wrapper.emitted('discard')).toHaveLength(1);
  });
});

describe('an own card', () => {
  it('starts with a blank text field and every circle off (IKI-5-R5)', () => {
    ownCard();
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('');
    expect(pressed()).toEqual([]);
    expect(hint()).toBe('Write a few words to make this card.');
    expect(wrapper.findAll('button').some((b) => b.text() === 'Cancel')).toBe(true);
  });
});

describe('a card from a friend', () => {
  it('shows the question that produced it, with the question’s circle on (IKI-7-R7)', () => {
    wrapper = mount(CardForm, {
      props: { kicker: 'From a friend', kickerCircle: 'good', title: 'Fixing my bike', context: 'They were asked: “What do you go to them for help with?”', preselected: 'good' },
      attachTo: document.body,
    });
    expect(wrapper.text()).toContain('They were asked: “What do you go to them for help with?”');
    expect(pressed()).toEqual(['What you are good at']);
    expect(keep().attributes('disabled')).toBeUndefined();
  });
});
