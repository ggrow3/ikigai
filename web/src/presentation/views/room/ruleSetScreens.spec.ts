// Requirements: IKI-50-R8, IKI-14-R8, IKI-18-R8
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { sampleRooms } from '@/application/queries/sampleRooms';
import LobbyScreen from './LobbyScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const global = { plugins: [router] };

beforeEach(() => setActivePinia(createPinia()));

describe('the lobby under a rule set that is not the standard one (IKI-50-R8)', () => {
  const house = () => sampleRooms.lobbyHouseRules();

  it('shows the ranges of the settings from the room’s rule values (IKI-14-R8)', () => {
    const lobby = mount(LobbyScreen, { props: { room: house(), error: null }, global });
    const writing = lobby.findAll('label').find((label) => label.text().startsWith('Writing time'))!;
    expect(writing.text()).toContain('(2 to 8)');
    const field = lobby.get(`#${writing.attributes('for')}`);
    expect([field.attributes('min'), field.attributes('max')]).toEqual(['2', '8']);
    expect(lobby.findAll('option').map((option) => option.attributes('value'))).toEqual(['50', '75', '100']);
  });

  it('does not send a number outside the room’s range, and sends one inside it', async () => {
    const lobby = mount(LobbyScreen, { props: { room: house(), error: null }, global });
    const writing = lobby.findAll('label').find((label) => label.text().startsWith('Writing time'))!;
    const field = lobby.get(`#${writing.attributes('for')}`);
    await field.setValue('9');
    expect(lobby.emitted('updateSettings')).toBeUndefined();
    await field.setValue('8');
    expect(lobby.emitted('updateSettings')![0]![0]).toMatchObject({ writingMinutes: 8 });
  });

  it('says what the player count gives under the room’s rule values (IKI-18-R8)', () => {
    expect(mount(LobbyScreen, { props: { room: house(), error: null }, global }).text()).toContain('Everyone writes 9 cards and receives 9.');
  });
});

describe('the lobby under the standard rule set', () => {
  it('shows the ranges of the tickets', () => {
    const lobby = mount(LobbyScreen, { props: { room: sampleRooms.lobbyHost(), error: null }, global });
    const writing = lobby.findAll('label').find((label) => label.text().startsWith('Writing time'))!;
    expect(writing.text()).toContain('(3 to 10)');
    expect(lobby.findAll('option').map((option) => option.attributes('value'))).toEqual(['25', '50', '75', '100']);
  });
});
