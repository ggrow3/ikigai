// Requirements: IKI-57-R1, IKI-57-R4, IKI-57-R5, IKI-57-R8, IKI-57-R12, IKI-18-R2, IKI-25-R6
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { sampleRooms } from '@/application/queries/sampleRooms';
import { defaultSettings } from '@/domain/match/contract';
import LobbyScreen from './LobbyScreen.vue';
import WritingScreen from './WritingScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const global = { plugins: [router] };
/** The field a label names, found by the label's visible text. */
const field = (wrapper: VueWrapper, label: string) => {
  const found = wrapper.findAll('label').find((l) => l.text().startsWith(label));
  return wrapper.find(`[id="${found!.attributes('for')}"]`);
};
const note = 'The people you write about will read your answers. Leave out anything you would rather not share.';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the lobby with introductions', () => {
  it('offers the host a switch that is off at first, and shows no questions while it is off (IKI-57-R1)', async () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyHost(), error: null }, global });
    const box = field(wrapper, 'Introductions');
    expect((box.element as HTMLInputElement).checked).toBe(false);
    expect(wrapper.text()).not.toContain(note);
    expect(wrapper.text()).not.toContain('answered');
    await box.setValue(true);
    expect(wrapper.emitted('updateSettings')).toEqual([[{ ...defaultSettings, introductions: true }]]);
  });

  it('shows a guest the setting read-only (IKI-18-R2)', () => {
    const off = mount(LobbyScreen, { props: { room: sampleRooms.lobbyGuest(), error: null }, global });
    expect(off.findAll('input[type="checkbox"]')).toHaveLength(0);
    const rows = (wrapper: VueWrapper) => Object.fromEntries(wrapper.findAll('dt').map((dt, index) => [dt.text(), wrapper.findAll('dd')[index]!.text()]));
    expect(rows(off)['Introductions: everyone answers six questions about themselves']).toBe('Off');
    const on = mount(LobbyScreen, { props: { room: sampleRooms.lobbyIntroductionsGuest(), error: null }, global });
    expect(rows(on)['Introductions: everyone answers six questions about themselves']).toBe('On');
  });

  it('shows each player the six questions under the words about who reads the answers, with their own answers filled in (IKI-57-R4)', () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyIntroductionsHost(), error: null }, global });
    expect(wrapper.find('h2 + p').exists()).toBe(true);
    expect(wrapper.text()).toContain(note);
    const questions = sampleRooms.lobbyIntroductionsHost().introductionQuestions;
    expect(questions).toHaveLength(6);
    for (const question of questions) expect(field(wrapper, question.text).attributes('maxlength')).toBe('120');
    expect((field(wrapper, 'What do you do for work').element as HTMLInputElement).value).toBe('I teach maths to teenagers');
    expect((field(wrapper, 'What did you love doing').element as HTMLInputElement).value).toBe('');
    expect(wrapper.text()).toContain('About your life');
    expect(wrapper.text()).toContain('About you and other people');
  });

  it('shows how many questions each player has answered, and none of the answers of the others (IKI-57-R8)', () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyIntroductionsGuest(), error: null }, global });
    const rows = wrapper.findAll('.players li').map((li) => li.text());
    expect(rows[0]).toContain('Ana');
    expect(rows[0]).toContain('2 of 6 answered');
    expect(rows[1]).toContain('6 of 6 answered');
    expect(rows[2]).toContain('0 of 6 answered');
    expect(rows[3]).toContain('3 of 6 answered');
    expect(wrapper.text()).not.toContain('I teach maths');
  });

  it('sends an answer a second after the typing stops, or when the field is left, and not twice (IKI-57-R5)', async () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyIntroductionsGuest(), error: null }, global });
    const first = field(wrapper, 'What do you do for work');
    await first.setValue('I drive a van');
    vi.advanceTimersByTime(900);
    expect(wrapper.emitted('saveIntroduction')).toBeUndefined();
    vi.advanceTimersByTime(200);
    expect(wrapper.emitted('saveIntroduction')).toEqual([['bio-1', 'I drive a van']]);
    await first.trigger('blur');
    expect(wrapper.emitted('saveIntroduction')).toHaveLength(1);
    const second = field(wrapper, 'What do friends come to you for');
    await second.setValue('Directions');
    await second.trigger('blur');
    expect(wrapper.emitted('saveIntroduction')![1]).toEqual(['people-1', 'Directions']);
    vi.advanceTimersByTime(2000);
    expect(wrapper.emitted('saveIntroduction')).toHaveLength(2);
  });

  it('sends what was typed when the screen goes away under the player’s hands', async () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyIntroductionsGuest(), error: null }, global });
    await field(wrapper, 'What do you do for work').setValue('Half an ans');
    // What a wrapper has emitted cannot be asked for once it is unmounted, so the record is taken first.
    const emitted = wrapper.emitted();
    wrapper.unmount();
    expect(emitted.saveIntroduction).toEqual([['bio-1', 'Half an ans']]);
  });
});

describe('the writing round with introductions', () => {
  it('shows each subject’s answers with their questions above that subject’s slots (IKI-57-R12)', () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingIntroductions() }, global });
    const groups = wrapper.findAll('fieldset');
    expect(groups).toHaveLength(3);
    const ben = groups[0]!;
    expect(ben.find('legend').text()).toBe('About Ben');
    expect(ben.find('h2').text()).toBe('What Ben said about themselves');
    expect(ben.findAll('dt').map((dt) => dt.text())).toEqual([
      'What do you do for work, or what did you study?', 'What is a skill you taught yourself?', 'In a group, do you lead, plan, listen or make people laugh?']);
    expect(ben.findAll('dd').map((dd) => dd.text())).toEqual(['Nursing, mostly night shifts', 'Bread, after many bricks', 'I plan, and bring the snacks']);
    // The answers come before the first slot of the group.
    expect(ben.html().indexOf('Nursing')).toBeLessThan(ben.html().indexOf('<input'));
    expect(groups[2]!.findAll('dd')).toHaveLength(2);
  });

  it('says so where a subject gave no introduction (IKI-57-R12)', () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingIntroductions() }, global });
    const cy = wrapper.findAll('fieldset')[1]!;
    expect(cy.text()).toContain('Cy gave no introduction');
    expect(cy.findAll('dd')).toHaveLength(0);
  });

  it('shows nothing of introductions while they are off', () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingStart() }, global });
    expect(wrapper.text()).not.toContain('gave no introduction');
    expect(wrapper.findAll('dl')).toHaveLength(0);
  });

  it('shows an answer as text, never as markup (IKI-25-R6)', () => {
    const base = sampleRooms.writingIntroductions();
    const room = base.apply({ type: 'IntroductionsShown', version: base.version, answers: [{ playerId: 'p1', questionId: 'bio-1', text: '<b>bold</b>' }] })!;
    const wrapper = mount(WritingScreen, { props: { room }, global });
    expect(wrapper.find('dd').text()).toBe('<b>bold</b>');
    expect(wrapper.find('dd b').exists()).toBe(false);
  });
});
