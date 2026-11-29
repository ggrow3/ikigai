// Requirements: IKI-58-R1, IKI-58-R3, IKI-58-R4, IKI-58-R6, IKI-58-R8, IKI-58-R10, IKI-58-R11, IKI-58-R13, IKI-58-R14, IKI-58-R15, IKI-58-R16,
// IKI-58-R18, IKI-58-R19, IKI-58-R20
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { SoloGame, type SoloResult } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import PatienceScreen from './PatienceScreen.vue';
import StartScreen from './StartScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const texts = Array.from({ length: 20 }, (_, i) => `Card ${i}`);
const all: Circle[] = ['love', 'good', 'needs', 'paid'];
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
const freeOf = (game: SoloGame, column: number) => game.patience!.columns[column]!.find((card) => card.free)!.place;
const keep = (game: SoloGame, column: number, circles: Circle[]) => ok(ok(game.takeCard(freeOf(game, column))).keepCurrent(circles));
const discard = (game: SoloGame, column: number) => ok(ok(game.takeCard(freeOf(game, column))).discardCurrent());
const show = (game: SoloGame) => mount(PatienceScreen, {
  props: { view: game.patience!, item: game.current, keptCards: game.cards.length, canUndo: game.canUndo },
  global: { plugins: [router] }, attachTo: document.body,
});
type Wrapper = ReturnType<typeof mount>;
const named = (wrapper: Wrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name);
const fresh = () => SoloGame.patienceWith(texts);

describe('the start screen', () => {
  const start = (props: Record<string, unknown> = {}) => mount(StartScreen, { props: { savedCards: null, ...props } });

  it('offers Patience beside Quick and Full, with its words (IKI-58-R1)', async () => {
    const wrapper = start();
    const patience = wrapper.findAll('button').find((b) => b.text().startsWith('Patience'))!;
    expect(patience.text()).toContain('20 cards · win or lose');
    await patience.trigger('click');
    expect(wrapper.emitted('start')).toEqual([['patience']]);
    expect(wrapper.findAll('button').some((b) => b.text().startsWith('Quick game'))).toBe(true);
    expect(wrapper.findAll('button').some((b) => b.text().startsWith('Full game'))).toBe(true);
  });

  it('shows the best number of turns under Patience when one is kept (IKI-58-R18)', () => {
    expect(start().text()).not.toContain('Best:');
    expect(start({ patienceBest: 7 }).text()).toContain('Best: out in 7 turns');
    expect(start({ patienceBest: 1 }).text()).toContain('Best: out in 1 turn');
  });
});

describe('the table of Patience', () => {
  it('shows every card in 4 columns and says which are free (IKI-58-R3)', () => {
    const wrapper = show(fresh());
    const columns = wrapper.findAll('.column');
    expect(columns).toHaveLength(4);
    expect(columns.map((column) => column.findAll('button').length)).toEqual([5, 5, 5, 5]);
    expect(columns[1]!.findAll('button').map((b) => b.text())).toEqual(['Card 5', 'Card 6', 'Card 7', 'Card 8', 'Card 9free']);
    wrapper.unmount();
  });

  it('shows the places, the discards, the turns and the regions in words (IKI-58-R11)', () => {
    const wrapper = show(discard(keep(fresh(), 0, ['love', 'good']), 1));
    const said = wrapper.text();
    expect(said).toContain('Turns taken: 2');
    expect(said).toContain('2 discards left');
    expect(wrapper.findAll('.places li').map((li) => li.text())).toEqual(['Love: 5 places left', 'Good at: 5 places left', 'World needs: 6 places left', 'Paid for: 6 places left']);
    expect(wrapper.findAll('.regions li').map((li) => li.text())).toEqual(
      ['Passion: has a card', 'Mission: empty', 'Profession: empty', 'Vocation: empty', 'Ikigai: empty']);
    wrapper.unmount();
  });

  it('asks for a free card, and only says why for a card that is not free (IKI-58-R4, IKI-58-R6)', async () => {
    const wrapper = show(fresh());
    await named(wrapper, 'Card 7')!.trigger('click');
    expect(wrapper.emitted('take')).toBeUndefined();
    expect(wrapper.find('.notice').text()).toBe('Only the bottom card of a column can be taken.');
    await named(wrapper, 'Card 9free')!.trigger('click');
    expect(wrapper.emitted('take')).toEqual([[9]]);
    wrapper.unmount();
  });

  it('shows the card on the table with Keep, Discard and Put it back (IKI-58-R4)', async () => {
    const wrapper = show(ok(fresh().takeCard(9)));
    expect(wrapper.find('article h2').text()).toBe('Card 9');
    expect(wrapper.findAll('article button[aria-pressed]')).toHaveLength(4);
    expect(wrapper.findAll('article button[aria-pressed="true"]')).toHaveLength(0);
    // The card that was taken is marked in its column.
    expect(wrapper.find('.column button[aria-pressed="true"]').text()).toBe('Card 9free');
    await named(wrapper, 'Put it back')!.trigger('click');
    expect(wrapper.emitted('putBack')).toHaveLength(1);
    await wrapper.findAll('article button[aria-pressed]')[0]!.trigger('click');
    await named(wrapper, 'Keep card')!.trigger('click');
    expect(wrapper.emitted('keep')).toEqual([[['love']]]);
    await named(wrapper, 'Discard')!.trigger('click');
    expect(wrapper.emitted('discard')).toHaveLength(1);
    wrapper.unmount();
  });

  it('disables the toggle of a circle with no place left and says it is full (IKI-58-R8)', () => {
    let game = fresh();
    for (const column of [0, 1, 2, 3, 0, 1]) game = keep(game, column, ['love']);
    const wrapper = show(ok(game.takeCard(freeOf(game, 2))));
    const toggles = wrapper.findAll('article button[aria-pressed]');
    expect(toggles[0]!.attributes('disabled')).toBeDefined();
    expect(toggles[0]!.text()).toContain('full');
    expect(toggles[1]!.attributes('disabled')).toBeUndefined();
    wrapper.unmount();
  });

  it('disables Discard while no discard is left (IKI-58-R10)', () => {
    let game = fresh();
    for (const column of [0, 1, 2]) game = discard(game, column);
    const wrapper = show(ok(game.takeCard(freeOf(game, 3))));
    expect(named(wrapper, 'Discard')!.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('0 discards left');
    wrapper.unmount();
  });

  it('offers Undo, and no own card and no friend round (IKI-58-R19, IKI-58-R20)', async () => {
    const wrapper = show(keep(fresh(), 0, ['love']));
    await named(wrapper, 'Undo last card')!.trigger('click');
    expect(wrapper.emitted('undo')).toHaveLength(1);
    expect(named(wrapper, 'Write your own card')).toBeUndefined();
    expect(named(wrapper, 'Friend round')).toBeUndefined();
    expect(named(show(fresh()), 'Undo last card')!.attributes('disabled')).toBeDefined();
    wrapper.unmount();
  });

  it('gives up only once it is confirmed (IKI-58-R15)', async () => {
    const wrapper = show(fresh());
    await named(wrapper, 'Give up')!.trigger('click');
    expect(wrapper.emitted('giveUp')).toBeUndefined();
    await named(wrapper, 'No, keep playing')!.trigger('click');
    expect(named(wrapper, 'Yes, give up')).toBeUndefined();
    await named(wrapper, 'Give up')!.trigger('click');
    await named(wrapper, 'Yes, give up')!.trigger('click');
    expect(wrapper.emitted('giveUp')).toHaveLength(1);
    wrapper.unmount();
  });
});

describe('the end of a game of Patience', () => {
  const out = () => {
    let game = fresh();
    ([['love', 'good'], ['love', 'needs'], ['good', 'paid'], ['needs', 'paid'], all] as Circle[][]).forEach((circles, turn) => { game = keep(game, turn % 4, circles); });
    return game;
  };

  it('says in how many turns the player is out (IKI-58-R13)', () => {
    const wrapper = show(out());
    expect(wrapper.find('article h2').text()).toBe('You are out in 5 turns');
    expect(wrapper.find('.column button').exists()).toBe(false);
    wrapper.unmount();
  });

  it('names the regions left empty when the game is lost (IKI-58-R14)', () => {
    const wrapper = show(ok(keep(fresh(), 0, ['love', 'good']).giveUp()));
    expect(wrapper.find('article h2').text()).toBe('Not out this time');
    expect(wrapper.find('article').text()).toContain('No card in Mission, Profession, Vocation and Ikigai.');
    wrapper.unmount();
  });

  it('offers the results and another game (IKI-58-R16)', async () => {
    const wrapper = show(out());
    expect(named(wrapper, 'See my ikigai')!.attributes('href')).toBe('/solo/results');
    await named(wrapper, 'Play Patience again')!.trigger('click');
    expect(wrapper.emitted('again')).toHaveLength(1);
    expect(named(wrapper, 'Give up')).toBeUndefined();
    wrapper.unmount();
  });
});
