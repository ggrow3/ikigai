// Requirements: IKI-61-R1, IKI-61-R2, IKI-61-R3, IKI-61-R4, IKI-61-R5, IKI-61-R6, IKI-61-R7, IKI-61-R8, IKI-61-R9, IKI-61-R10
import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { messages } from '../i18n/messages.en';
import { createAppRouter, routes } from '../router';
import HowToPlayView from './HowToPlayView.vue';
import CreateJoinScreen from './room/CreateJoinScreen.vue';
import StartScreen from './solo/StartScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const page = () => mount(HowToPlayView, { global: { plugins: [router] } });
const steps = (wrapper: VueWrapper, part: string) => wrapper.findAll(`${part} ol li`).map((li) => li.text());
const headings = (wrapper: VueWrapper, level: string) => wrapper.findAll(level).map((h) => h.text());

describe('the How to play page', () => {
  it('has an address of its own and a place in the menu (IKI-61-R1)', () => {
    expect(routes.some((route) => route.path === '/how-to-play')).toBe(true);
    expect(messages.app.nav.howTo).toBe('How to play');
    expect(page().find('h1').text()).toBe('How to play');
  });

  it('has a part for each way of playing (IKI-61-R2, IKI-61-R3, IKI-61-R4)', () => {
    const wrapper = page();
    expect(headings(wrapper, 'h2')).toEqual(['Solo Discovery', 'Play with friends', 'At a table, with no screens']);
    expect(headings(wrapper, 'h3')).toEqual(['Two players', '3 to 8 players', '9 to 16 players', 'Two extras the host can turn on', 'Good to know, in any match']);
    expect(wrapper.findAll('nav.parts a').map((a) => [a.text(), a.attributes('href')])).toEqual([
      ['Solo Discovery', '/how-to-play#solo'], ['Play with friends', '/how-to-play#friends'], ['At a table, with no screens', '/how-to-play#table'],
    ]);
    for (const id of ['solo', 'friends', 'two', 'group', 'large', 'extras', 'table']) expect(wrapper.find(`#${id}`).exists()).toBe(true);
  });

  it('gives Solo Discovery as numbered steps, with the solo game’s numbers (IKI-61-R2, IKI-61-R6)', () => {
    const solo = steps(page(), '#solo');
    expect(solo).toHaveLength(9);
    expect(solo[0]).toBe('Choose Quick (16 cards to sort and 4 questions) or Full (37 and 8).');
    expect(solo[2]).toContain('80 characters at most');
    expect(solo[5]).toContain('up to 5 questions about you');
    expect(solo[7]).toBe('Press “See my ikigai”. If more than 3 cards are in all four circles, choose the 3 that stay. Each of the others loses the circle it fits least.');
  });

  it('gives a match of two as numbered steps (IKI-61-R2, IKI-61-R6)', () => {
    const wrapper = page();
    const two = wrapper.findAll('ol.two li').map((li) => li.text());
    expect(two).toHaveLength(5);
    expect(two[1]).toBe('Each of you writes 8 cards about the other, 2 for each circle. You both know who wrote them.');
    expect(two[2]).toBe('Each of you chooses up to half of the cards about you and puts each in every circle it fits.');
    expect(two[4]).toBe('The writer scores 1 point for each circle a chosen card is in, and 2 points for each star.');
  });

  it('gives a match of 3 to 8 round by round, with the times and points of the rule set (IKI-61-R2, IKI-61-R6)', () => {
    const wrapper = page();
    expect(headings(wrapper, 'h4')).toEqual([
      'Set up', 'Round 1: Writing (6 minutes)', 'Round 2: Building (3 minutes)', 'Round 3: Voting (45 seconds for each board)', 'The reveal and the scores',
    ]);
    const group = wrapper.findAll('ol.group li').map((li) => li.text());
    expect(group).toHaveLength(18);
    expect(group[1]).toBe('The host shares the room code (5 characters) or the link.');
    expect(group[5]).toBe('Write a few words on each, 80 characters at most. Be kind or funny, never cruel.');
    expect(group[9]).toBe('Choose the ones you like most: up to half of them.');
    expect(group[15]).toBe('The writer of a card scores 1 point for each circle it was put in and 2 points for each vote. A card in all four circles with two votes scores 4 + 4 = 8.');
    // The steps are numbered through, from setting up to the scores.
    expect(wrapper.findAll('ol.group').map((ol) => ol.attributes('start'))).toEqual(['1', '5', '9', '12', '15']);
  });

  it('shows how many cards a player writes for each number of players (IKI-61-R5)', () => {
    const wrapper = page();
    expect(wrapper.findAll('#friends table th').map((th) => th.text())).toEqual(['Players', 'Cards about each other player', 'Cards you write in all']);
    expect(wrapper.findAll('#friends table tbody tr').map((tr) => tr.findAll('td').map((td) => td.text()))).toEqual([
      ['3', '6', '12'], ['4', '4', '12'], ['5', '3', '12'], ['6', '3', '15'], ['7', '2', '12'], ['8', '2', '14'],
    ]);
  });

  it('says how a large group differs (IKI-61-R3, IKI-61-R6)', () => {
    const wrapper = page();
    expect(wrapper.find('p.large-intro').text()).toBe('As for 3 to 8 players, with three differences:');
    expect(wrapper.findAll('ul.large li').map((li) => li.text())).toEqual([
      'You write 3 cards about each of 4 players, 12 in all. The game picks which 4.',
      'All boards are voted on together. You have 3 “Funniest” and 3 “Most accurate” votes for the whole room, at most one of each on any one board. The time is 20 seconds for each board, 5 minutes at most.',
      'At the reveal the boards move on by themselves every 15 seconds. The host can pause or skip ahead.',
    ]);
  });

  it('describes the two extras the host can turn on (IKI-61-R4)', () => {
    const extras = page().findAll('ul.extras li').map((li) => li.text());
    expect(extras).toHaveLength(2);
    expect(extras[0]).toContain('Introductions');
    expect(extras[0]).toContain('up to 6 short questions');
    expect(extras[1]).toContain('Anti-ikigai');
    expect(extras[1]).toContain('what they hate');
  });

  it('gives the table game in the steps and the words of the printed rules sheet (IKI-61-R7)', () => {
    const wrapper = page();
    const printed = messages.print.rules.steps;
    const table = steps(wrapper, '#table');
    expect(table).toHaveLength(7);
    expect(table).toEqual(printed.map((step) => `${step.name}. ${step.text}`));
    expect(wrapper.find('#table a').attributes('href')).toBe('/print');
  });

  it('puts the printed sheet’s table of blank cards under those steps, which send the reader to it (IKI-61-R10)', () => {
    const wrapper = page();
    const sheet = messages.print.rules;
    expect(sheet.steps[0]!.text).toContain('the table below');
    expect(wrapper.find('#table table caption').text()).toBe(sheet.blanksTitle);
    expect(wrapper.findAll('#table table th').map((th) => th.text())).toEqual([sheet.blanksPlayers, sheet.blanksPerOther, sheet.blanksEach]);
    expect(wrapper.findAll('#table table tbody tr').map((tr) => tr.findAll('td').map((td) => td.text()))).toEqual([
      ['3', '6', '12'], ['4', '4', '12'], ['5', '3', '12'], ['6', '3', '15'], ['7', '2', '12'], ['8', '2', '14'],
    ]);
  });
});

describe('the links to the directions', () => {
  it('lead from the solo start screen to the part about Solo Discovery (IKI-61-R8)', async () => {
    const wrapper = mount(StartScreen, { props: { savedCards: null } });
    const link = wrapper.findAll('a').find((a) => a.text() === 'How this works')!;
    expect(link.attributes('href')).toBe('/how-to-play#solo');
    await link.trigger('click');
    expect(wrapper.emitted('howTo')).toHaveLength(1);
  });

  it('lead from the Play with friends screen to the part about a match (IKI-61-R8)', async () => {
    const wrapper = mount(CreateJoinScreen, { props: { error: null } });
    const link = wrapper.findAll('a').find((a) => a.text() === 'How this works')!;
    expect(link.attributes('href')).toBe('/how-to-play#friends');
    await link.trigger('click');
    expect(wrapper.emitted('howTo')).toHaveLength(1);
  });

  it('scroll a part into view when the page is opened at it (IKI-61-R9)', () => {
    const behaviour = createAppRouter().options.scrollBehavior!;
    const at = (hash: string) => behaviour({ hash } as never, {} as never, null);
    expect(at('#friends')).toEqual({ el: '#friends' });
    expect(at('')).toBeUndefined();
  });
});
