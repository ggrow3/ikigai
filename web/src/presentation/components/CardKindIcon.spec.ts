// Requirements: IKI-53-R23, IKI-53-R24, IKI-53-R25
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import FriendAnswerScreen from '../views/solo/FriendAnswerScreen.vue';
import FriendReviewScreen from '../views/solo/FriendReviewScreen.vue';
import SortingScreen from '../views/solo/SortingScreen.vue';
import StyleGuideView from '../views/gallery/StyleGuideView.vue';
import CardKindIcon from './CardKindIcon.vue';
import CardList from './CardList.vue';
import { cardKinds } from './cardKinds';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const none = { love: 0, good: 0, needs: 0, paid: 0 };
const table = (props: Record<string, unknown> = {}) => mount(SortingScreen, {
  props: { position: 4, total: 20, item: { kind: 'deck', text: 'Making music' }, keptIn: none, keptCards: 0, ...props },
  global: { plugins: [router] },
});
/** The kinds of the shapes shown on the card on the table. */
const shapesOn = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('article [data-card-kind]').map((shape) => shape.attributes('data-card-kind'));

describe('the shape of a kind of card', () => {
  it('is one of six: deck, prompt, own, friend, duel and second look (IKI-53-R23)', () => {
    expect([...cardKinds]).toEqual(['deck', 'prompt', 'own', 'friend', 'duel', 'look']);
  });

  it('has an outline no other kind has (IKI-53-R23)', () => {
    const outlines = cardKinds.map((kind) => mount(CardKindIcon, { props: { kind } }).findAll('path').map((path) => path.attributes('d')).join(' '));
    expect(outlines.every((outline) => outline.length > 0)).toBe(true);
    expect(new Set(outlines).size).toBe(6);
  });

  it('is hidden from a screen reader, which reads the words beside it (IKI-53-R23)', () => {
    for (const kind of cardKinds) {
      const shape = mount(CardKindIcon, { props: { kind } }).find('svg');
      expect(shape.attributes('aria-hidden')).toBe('true');
      expect(shape.attributes('data-card-kind')).toBe(kind);
      expect(shape.text()).toBe('');
    }
  });
});

describe('the card on the table', () => {
  it('shows the deck shape on a deck card (IKI-53-R23)', () => {
    expect(shapesOn(table())).toEqual(['deck']);
    expect(table({ item: { kind: 'deck', text: 'Another card' } }).find('article [data-card-kind]').attributes('data-card-kind')).toBe('deck');
  });

  it('shows the prompt shape on a prompt card, with its circle still named (IKI-53-R23)', () => {
    const wrapper = table({ item: { kind: 'prompt', circle: 'needs', text: 'A problem you wish someone would fix' } });
    expect(shapesOn(wrapper)).toEqual(['prompt']);
    expect(wrapper.find('article .kicker').text()).toContain('What the world needs');
  });

  it('shows the own card shape while the player writes a card of their own (IKI-53-R23)', () => {
    expect(shapesOn(table({ own: true }))).toEqual(['own']);
  });

  it('shows the duel shape on a duel (IKI-53-R23)', () => {
    expect(shapesOn(table({ duel: ['Making music', 'Fixing what is broken'] }))).toEqual(['duel']);
  });

  it('shows the second look shape on a card that came back (IKI-53-R23)', () => {
    expect(shapesOn(table({ secondLook: true }))).toEqual(['look']);
  });

  it('shows no shape once the deck is finished', () => {
    expect(shapesOn(table({ item: null, position: 20 }))).toEqual([]);
  });
});

describe('the friend round', () => {
  it('shows the friend shape on the question a friend answers (IKI-53-R23)', () => {
    const wrapper = mount(FriendAnswerScreen, { props: { question: 'What do they do better than most?', left: 3 }, global: { plugins: [router] } });
    expect(shapesOn(wrapper)).toEqual(['friend']);
  });

  it('shows the friend shape on a card a friend wrote (IKI-53-R23)', () => {
    const wrapper = mount(FriendReviewScreen, { props: { card: { text: 'Listening', prompt: 'What do they do better than most?', circle: 'good' }, left: 2 }, global: { plugins: [router] } });
    expect(shapesOn(wrapper)).toEqual(['friend']);
  });
});

describe('a list of kept cards', () => {
  it('shows who wrote each card by its shape, and still tags it in words (IKI-53-R24, IKI-10-R3)', () => {
    const wrapper = mount(CardList, {
      props: { cards: [{ id: 1, text: 'From the deck', tag: null }, { id: 2, text: 'My own', tag: 'yours' }, { id: 3, text: 'They said', tag: 'friend' }] },
    });
    const rows = wrapper.findAll('li');
    expect(rows.map((row) => row.find('[data-card-kind]').attributes('data-card-kind'))).toEqual(['deck', 'own', 'friend']);
    expect(rows.map((row) => (row.find('.tag').exists() ? row.find('.tag').text() : null))).toEqual([null, 'yours', 'friend']);
    expect(rows.map((row) => row.text())).toEqual(['From the deck', 'My ownyours', 'They saidfriend']);
  });
});

describe('the style guide page', () => {
  it('shows the six card shapes together, each with the name of its kind (IKI-53-R25)', () => {
    const wrapper = mount(StyleGuideView, { global: { plugins: [router, createPinia()] } });
    const shown = wrapper.findAll('.card-kinds li');
    expect(shown.map((item) => item.find('[data-card-kind]').attributes('data-card-kind'))).toEqual([...cardKinds]);
    expect(shown.map((item) => item.text())).toEqual(['Deck card', 'Question card', 'Your own card', 'Friend card', 'Duel', 'Second look']);
  });
});
