// Requirements: IKI-59-R1, IKI-59-R2, IKI-59-R4, IKI-59-R5, IKI-59-R6, IKI-59-R7, IKI-59-R8, IKI-59-R9, IKI-59-R10, IKI-59-R11, IKI-59-R12,
// IKI-59-R13, IKI-59-R14, IKI-59-R16, IKI-59-R17, IKI-59-R18, IKI-59-R19
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { SoloGame, type SoloResult } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import { LocalSweepBestRepository } from '@/infrastructure/localSweepBestRepository';
import StartScreen from './StartScreen.vue';
import SweepScreen from './SweepScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const texts = Array.from({ length: 17 }, (_, i) => `Card ${i}`);
const doubts = [1, 6, 19];
const cardTiles = Array.from({ length: 20 }, (_, i) => i).filter((at) => !doubts.includes(at));
const random = seeded(2);
const ok = (result: SoloResult): SoloGame => {
  if (!result.ok) throw new Error(result.code);
  return result.game;
};
const placed = () => SoloGame.sweepWith(texts, doubts);
const keepAt = (game: SoloGame, at: number) => ok(ok(game.turnTile(at, random)).keepCurrent(['love']));
const show = (game: SoloGame) => mount(SweepScreen, {
  props: { view: game.sweep!, item: game.current, columns: 5 }, global: { plugins: [router] }, attachTo: document.body,
});
type Wrapper = ReturnType<typeof mount>;
const tiles = (wrapper: Wrapper) => wrapper.findAll('.tiles button');
const names = (wrapper: Wrapper) => tiles(wrapper).map((tile) => tile.attributes('aria-label'));
const named = (wrapper: Wrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name);

describe('the start screen', () => {
  const start = (props: Record<string, unknown> = {}) => mount(StartScreen, { props: { savedCards: null, ...props } });

  it('offers Sweep beside the other solo games, with its words (IKI-59-R1)', async () => {
    const wrapper = start();
    const sweep = wrapper.findAll('button').find((b) => b.text().startsWith('Sweep'))!;
    expect(sweep.text()).toContain('17 cards · 3 doubts');
    await sweep.trigger('click');
    expect(wrapper.emitted('start')).toEqual([['sweep']]);
    expect(wrapper.findAll('button').some((b) => b.text().startsWith('Patience'))).toBe(true);
  });

  it('shows the best under Sweep when one is kept (IKI-59-R16)', () => {
    expect(start().text()).not.toContain('Best:');
    expect(start({ sweepBest: 0 }).text()).toContain('Best: clean sweep');
    expect(start({ sweepBest: 1 }).text()).toContain('Best: 1 doubt turned');
    expect(start({ sweepBest: 2 }).text()).toContain('Best: 2 doubts turned');
  });
});

describe('the best result kept in the browser', () => {
  it('keeps a clean sweep, which is 0, apart from no result at all (IKI-59-R15)', () => {
    const storage = new Map<string, string>();
    const kept = new LocalSweepBestRepository({ getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => void storage.set(key, value), removeItem: (key) => void storage.delete(key) });
    expect(kept.load()).toBeNull();
    kept.save(0);
    expect(kept.load()).toBe(0);
    kept.save(2);
    expect(kept.load()).toBe(2);
  });
});

describe('the grid of Sweep', () => {
  it('shows 20 face-down tiles, each named by its row, its column and its state (IKI-59-R2, IKI-59-R18)', () => {
    const wrapper = show(SoloGame.startSweep());
    expect(tiles(wrapper)).toHaveLength(20);
    expect(names(wrapper)[7]).toBe('Row 2, column 3, face down');
    expect(names(wrapper)[19]).toBe('Row 4, column 5, face down');
    wrapper.unmount();
  });

  it('shows the doubts face down, the flags and the cards kept in words (IKI-59-R11)', () => {
    const wrapper = show(ok(ok(keepAt(placed(), 0).turnTile(1, random)).flagTile(6)));
    expect(wrapper.findAll('.counts li').map((li) => li.text())).toEqual(['2 doubts face down', '1 tile flagged', '0 cards kept']);
    wrapper.unmount();
  });

  it('asks for a face-down tile to be turned (IKI-59-R4)', async () => {
    const wrapper = show(placed());
    await tiles(wrapper)[7]!.trigger('click');
    expect(wrapper.emitted('turn')).toEqual([[7]]);
    wrapper.unmount();
  });

  it('shows the card on the table, and turns no other tile until it is decided (IKI-59-R4, IKI-59-R6)', async () => {
    const wrapper = show(ok(placed().turnTile(0, random)));
    expect(wrapper.find('article h2').text()).toBe('Card 0');
    expect(names(wrapper)[0]).toBe('Row 1, column 1, its card is on the table');
    await tiles(wrapper)[2]!.trigger('click');
    expect(wrapper.emitted('turn')).toBeUndefined();
    expect(wrapper.find('.notice').text()).toBe('Keep or discard the card on the table first.');
    await wrapper.findAll('article button[aria-pressed]')[0]!.trigger('click');
    await named(wrapper, 'Keep card')!.trigger('click');
    expect(wrapper.emitted('keep')).toEqual([[['love']]]);
    await named(wrapper, 'Discard')!.trigger('click');
    expect(wrapper.emitted('discard')).toHaveLength(1);
    wrapper.unmount();
  });

  it('shows on a decided tile how many doubts touch it, in its name as well (IKI-59-R5, IKI-59-R18)', () => {
    const wrapper = show(keepAt(keepAt(placed(), 0), 16));
    expect(tiles(wrapper)[0]!.text()).toBe('2');
    expect(names(wrapper)[0]).toBe('Row 1, column 1, turned, 2 doubts nearby');
    expect(tiles(wrapper)[16]!.text()).toBe('0');
    expect(names(wrapper)[16]).toBe('Row 4, column 2, turned, 0 doubts nearby');
    expect(names(keepAt(placed(), 12) && show(keepAt(placed(), 12)))[12]).toBe('Row 3, column 3, turned, 1 doubt nearby');
    wrapper.unmount();
  });

  it('says which card a doubt took, or that nothing was lost (IKI-59-R7, IKI-59-R8)', () => {
    const took = show(ok(keepAt(placed(), 0).turnTile(1, random)));
    expect(took.find('.notice').text()).toBe('A doubt. You lost “Card 0”.');
    expect(names(took)[1]).toBe('Row 1, column 2, a doubt');
    expect(tiles(took)[1]!.text()).toBe('Doubt');
    took.unmount();
    const nothing = show(ok(placed().turnTile(1, random)));
    expect(nothing.find('.notice').text()).toBe('A doubt. Nothing was lost.');
    nothing.unmount();
  });

  it('will not turn a flagged tile, and says to take the flag off first (IKI-59-R10, IKI-59-R18)', async () => {
    const wrapper = show(ok(placed().flagTile(2)));
    expect(names(wrapper)[2]).toBe('Row 1, column 3, flagged');
    await tiles(wrapper)[2]!.trigger('click');
    expect(wrapper.emitted('turn')).toBeUndefined();
    expect(wrapper.find('.notice').text()).toBe('Take the flag off first.');
    wrapper.unmount();
  });

  it('flags with a press while the flag switch is on (IKI-59-R9)', async () => {
    const wrapper = show(placed());
    await named(wrapper, 'Flag tiles')!.trigger('click');
    await tiles(wrapper)[3]!.trigger('click');
    expect(wrapper.emitted('flag')).toEqual([[3]]);
    expect(wrapper.emitted('turn')).toBeUndefined();
    wrapper.unmount();
  });

  it('moves the focus with the arrow keys and flags with F (IKI-59-R19)', async () => {
    const wrapper = show(placed());
    const all = tiles(wrapper);
    (all[0]!.element as HTMLElement).focus();
    await all[0]!.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(all[1]!.element);
    await all[1]!.trigger('keydown', { key: 'ArrowDown' });
    expect(document.activeElement).toBe(all[6]!.element);
    await all[6]!.trigger('keydown', { key: 'f' });
    expect(wrapper.emitted('flag')).toEqual([[6]]);
    // The edges stop the focus: it does not wrap to another row.
    (all[4]!.element as HTMLElement).focus();
    await all[4]!.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(all[4]!.element);
    await all[4]!.trigger('keydown', { key: 'ArrowUp' });
    expect(document.activeElement).toBe(all[4]!.element);
    wrapper.unmount();
  });

  it('offers no own card, no friend round and no undo (IKI-59-R17)', () => {
    const wrapper = show(keepAt(placed(), 0));
    expect(named(wrapper, 'Write your own card')).toBeUndefined();
    expect(named(wrapper, 'Friend round')).toBeUndefined();
    expect(named(wrapper, 'Undo last card')).toBeUndefined();
    wrapper.unmount();
  });
});

describe('the end of a game of Sweep', () => {
  const won = (turned: number[]) => {
    let game = placed();
    for (const at of turned) game = ok(game.turnTile(at, random));
    for (const at of cardTiles) game = keepAt(game, at);
    return game;
  };

  it('calls a win with no doubt turned a clean sweep (IKI-59-R13, IKI-59-R14)', () => {
    const wrapper = show(won([]));
    expect(wrapper.find('article h2').text()).toBe('Clean sweep');
    expect(wrapper.find('article').text()).toContain('No doubt turned.');
    wrapper.unmount();
  });

  it('says how many doubts were turned on the way to a win (IKI-59-R13, IKI-59-R14)', () => {
    const wrapper = show(won([19]));
    expect(wrapper.find('article h2').text()).toBe('You turned every card');
    expect(wrapper.find('article').text()).toContain('1 doubt turned.');
    wrapper.unmount();
  });

  it('shows every tile face up when the game is lost (IKI-59-R12)', async () => {
    let game = keepAt(placed(), 0);
    for (const at of doubts) game = ok(game.turnTile(at, random));
    const wrapper = show(game);
    expect(wrapper.find('article h2').text()).toBe('Three doubts');
    expect(wrapper.find('article').text()).toContain('3 doubts turned.');
    expect(names(wrapper).some((name) => name!.endsWith('face down') || name!.endsWith('flagged'))).toBe(false);
    expect(names(wrapper)[7]).toBe('Row 2, column 3, not turned: Card 5');
    await tiles(wrapper)[7]!.trigger('click');
    expect(wrapper.emitted('turn')).toBeUndefined();
    wrapper.unmount();
  });

  it('offers the results and another game (IKI-59-R14)', async () => {
    const wrapper = show(won([]));
    expect(named(wrapper, 'See my ikigai')!.attributes('href')).toBe('/solo/results');
    await named(wrapper, 'Play Sweep again')!.trigger('click');
    expect(wrapper.emitted('again')).toHaveLength(1);
    expect(named(wrapper, 'Flag tiles')).toBeUndefined();
    wrapper.unmount();
  });
});
