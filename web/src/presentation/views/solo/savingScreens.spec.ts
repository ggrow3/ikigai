// Requirements: IKI-2-R1, IKI-2-R6, IKI-11-R4, IKI-11-R7, IKI-11-R8, IKI-24-R2, IKI-24-R10, IKI-24-R12
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoomStore } from '@/application/stores/roomStore';
import { useSoloStore } from '@/application/stores/soloStore';
import CountdownTimer from '../../components/CountdownTimer.vue';
import ConnectionNotice from '../room/ConnectionNotice.vue';
import SaveNotice from './SaveNotice.vue';
import StartScreen from './StartScreen.vue';

beforeEach(() => setActivePinia(createPinia()));

type Wrapper = ReturnType<typeof mount>;
const button = (wrapper: Wrapper, name: string) => wrapper.findAll('button').find((b) => b.text() === name);

describe('the start screen', () => {
  it('offers Export only when there is a saved game, and Import always (IKI-11-R7, IKI-11-R8)', () => {
    const empty = mount(StartScreen, { props: { savedCards: null } });
    expect(button(empty, 'Export my cards')).toBeUndefined();
    expect(button(empty, 'Import saved cards')).toBeDefined();

    const saved = mount(StartScreen, { props: { savedCards: 3 } });
    expect(button(saved, 'Export my cards')).toBeDefined();
  });

  it('asks for an export (IKI-11-R7)', async () => {
    const wrapper = mount(StartScreen, { props: { savedCards: 3 } });
    await button(wrapper, 'Export my cards')!.trigger('click');
    expect(wrapper.emitted('export')).toHaveLength(1);
  });

  it('hands on the file the player chooses (IKI-11-R8)', async () => {
    const wrapper = mount(StartScreen, { props: { savedCards: null } });
    const picker = wrapper.find('input[type="file"]');
    const file = new File(['{}'], 'ikigai-cards.json', { type: 'application/json' });
    Object.defineProperty(picker.element, 'files', { value: [file], configurable: true });

    await picker.trigger('change');

    expect(wrapper.emitted('import')).toEqual([[file]]);
  });

  it('says when a file was not a saved game (IKI-2-R6)', () => {
    expect(mount(StartScreen, { props: { savedCards: null } }).find('[role="alert"]').exists()).toBe(false);
    const wrapper = mount(StartScreen, { props: { savedCards: null, importError: true } });
    expect(wrapper.get('[role="alert"]').text()).toBe('That file is not a saved Ikigai game.');
  });

  it('says where cards are saved, and that no account is needed (IKI-2-R1)', () => {
    expect(mount(StartScreen, { props: { savedCards: null } }).text()).toContain('saved in this browser only');
    expect(mount(StartScreen, { props: { savedCards: null, onServer: true } }).text()).toContain('without an account');
  });
});

describe('the save notice', () => {
  it('shows only while the latest cards have not reached the server (IKI-11-R4)', async () => {
    const wrapper = mount(SaveNotice);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    useSoloStore().saving('saving');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    useSoloStore().saving('unsaved');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[role="status"]').text()).toContain('Not saved yet');

    useSoloStore().saving('saved');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });
});

describe('the connection notice', () => {
  it('says the game is open in another tab (IKI-24-R12)', async () => {
    const wrapper = mount(ConnectionNotice);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);

    useRoomStore().connected('replaced');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[role="alert"]').text()).toContain('This game is open in another tab');
  });

  it('says the connection is being tried again (IKI-24-R10)', async () => {
    const wrapper = mount(ConnectionNotice);
    useRoomStore().connected('reconnecting');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[role="alert"]').text()).toContain('Trying again');
  });
});

describe('the countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T10:05:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('counts on the server’s clock, so a device 5 minutes fast shows what the others show (IKI-24-R2)', () => {
    // The server's clock says 10:00, this device says 10:05, and the phase ends at 10:01:30 by the server.
    useRoomStore().clockAhead(-5 * 60 * 1000);

    const wrapper = mount(CountdownTimer, { props: { deadline: '2026-11-27T10:01:30Z' } });

    expect(wrapper.get('[role="timer"]').text()).toContain('1:30');
    wrapper.unmount();
  });

  it('counts on this device’s clock when the two agree', () => {
    const wrapper = mount(CountdownTimer, { props: { deadline: '2026-11-27T10:05:45Z' } });
    expect(wrapper.get('[role="timer"]').text()).toContain('0:45');
    wrapper.unmount();
  });
});
