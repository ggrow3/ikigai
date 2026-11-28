// Requirements: IKI-27-R11, IKI-32-R5
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandResult } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { RoomView } from '@/domain/match/roomView';
import { snapshot } from '@/domain/match/testSupport';
import { seeded } from '@/domain/reflection/testSupport';
import ConnectionNotice from '@/presentation/views/room/ConnectionNotice.vue';
import { providePorts } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { startMatch } from './startMatch';

const tryAgain: CommandResult = { ok: false, errorCode: 'TryAgain', message: 'That did not go through. Try again.' };

/** A server whose store answers as the list says, one answer for each time it is asked. */
function serverThatAnswers(answers: CommandResult[]) {
  let asked = 0;
  const gateway = new Proxy({}, {
    get: (_, name) => {
      if (name === 'onEvent' || name === 'onConnection') return () => () => undefined;
      return async () => answers[Math.min(asked++, answers.length - 1)];
    },
  }) as MatchGateway;
  providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
  return { asked: () => asked };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
  useRoomStore().replace(RoomView.fromSnapshot(snapshot()));
});
afterEach(() => vi.useRealTimers());

describe('a command the server could not save', () => {
  it('is sent again by itself until it goes through, and the player is told meanwhile (IKI-27-R11)', async () => {
    const server = serverThatAnswers([tryAgain, tryAgain, { ok: true }]);
    const store = useRoomStore();

    const sending = startMatch();
    await vi.advanceTimersByTimeAsync(0);
    expect(server.asked()).toBe(1);
    expect(store.savingTrouble).toBe(true);
    // Nothing is shown as refused while it is still being tried.
    expect(store.error).toBeNull();

    await vi.advanceTimersByTimeAsync(999);
    expect(server.asked()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(server.asked()).toBe(2);
    expect(store.savingTrouble).toBe(true);

    await vi.advanceTimersByTimeAsync(2000);
    expect(await sending).toBeNull();
    expect(server.asked()).toBe(3);
    expect(store.savingTrouble).toBe(false);
    expect(store.error).toBeNull();
  });

  it('is given up after four tries, and the player is told it did not go through (IKI-27-R11)', async () => {
    const server = serverThatAnswers([tryAgain]);
    const store = useRoomStore();

    const sending = startMatch();
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000);

    expect(await sending).toBe('TryAgain');
    expect(server.asked()).toBe(4);
    expect(store.savingTrouble).toBe(false);
    expect(store.error?.errorCode).toBe('TryAgain');
  });

  it('is not sent again when the server refused it for a rule', async () => {
    const server = serverThatAnswers([{ ok: false, errorCode: 'TooFewPlayers', message: '' }]);

    expect(await startMatch()).toBe('TooFewPlayers');

    expect(server.asked()).toBe(1);
    expect(useRoomStore().savingTrouble).toBe(false);
  });
});

describe('the notice in the room', () => {
  it('says the game is having trouble saving, only while it is (IKI-27-R11)', async () => {
    const wrapper = mount(ConnectionNotice);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    useRoomStore().troubled(true);
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[role="status"]').text()).toBe('Having trouble saving, retrying');

    useRoomStore().troubled(false);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });
});
