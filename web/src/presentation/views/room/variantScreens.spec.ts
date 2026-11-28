// Requirements: IKI-40-R2, IKI-40-R4, IKI-40-R5, IKI-40-R7, IKI-40-R8, IKI-40-R13, IKI-40-R14, IKI-40-R16, IKI-40-R23
import { mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { sampleRooms } from '@/application/queries/sampleRooms';
import BuildingScreen from './BuildingScreen.vue';
import CreateJoinScreen from './CreateJoinScreen.vue';
import GalleryVotingScreen from './GalleryVotingScreen.vue';
import LobbyScreen from './LobbyScreen.vue';
import RevealScreen from './RevealScreen.vue';
import ScoresScreen from './ScoresScreen.vue';
import VotingScreen from './VotingScreen.vue';
import WritingScreen from './WritingScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const global = { plugins: [router] };
const named = (wrapper: VueWrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name || b.attributes('aria-label') === name);

beforeEach(() => setActivePinia(createPinia()));

describe('the lobby', () => {
  it('offers the solo game to a player who is alone, and cannot start (IKI-40-R5)', () => {
    const alone = mount(LobbyScreen, { props: { room: sampleRooms.lobbyAlone(), error: null }, global });
    expect(named(alone, 'Play solo instead')!.attributes('href')).toBe('/solo');
    expect(named(alone, 'Need at least 2 players')!.attributes('disabled')).toBeDefined();
  });

  it('lets two players start, says they play the Duo game, and no longer offers the solo game (IKI-40-R2)', () => {
    const two = mount(LobbyScreen, { props: { room: sampleRooms.lobbyTwo(), error: null }, global });
    expect(named(two, 'Start match')!.attributes('disabled')).toBeUndefined();
    expect(two.text()).toContain('Duo game: you each write about the other');
    expect(two.text()).toContain('Everyone writes 8 cards and receives 8.');
    expect(named(two, 'Play solo instead')).toBeUndefined();
  });

  it('says a large group writes about the next 4 players (IKI-40-R2)', () => {
    expect(mount(LobbyScreen, { props: { room: sampleRooms.lobbyFull(), error: null }, global }).text()).toContain('Large group game: you write about the next 4 players');
  });
});

describe('joining a full room', () => {
  it('suggests creating a second room (IKI-40-R4)', () => {
    const wrapper = mount(CreateJoinScreen, { props: { code: 'K7QXM', error: { errorCode: 'RoomFull', message: '' } }, global });
    expect(wrapper.get('[role="alert"]').text()).toBe('That room is full. A room holds 16 players, so create a second room.');
  });
});

describe('writing in Duo', () => {
  it('says the other player will know who wrote the cards (IKI-40-R7)', () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.duoWriting() }, global });
    expect(wrapper.get('h1').text()).toBe('Write cards about each other');
    expect(wrapper.text()).toContain('knows they are from you');
    expect(wrapper.text()).not.toContain('nobody is told who wrote it');
  });

  it('keeps the promise of hidden authors in a Standard match', () => {
    expect(mount(WritingScreen, { props: { room: sampleRooms.writingStart() }, global }).text()).toContain('nobody is told who wrote it');
  });
});

describe('building in Duo', () => {
  it('says who wrote each card (IKI-40-R7)', () => {
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.duoBuilding(), error: null }, global });
    expect(wrapper.findAll('li.panel')[0]!.text()).toContain('by Ben');
  });

  it('says nothing of authors in a Standard match', () => {
    expect(mount(BuildingScreen, { props: { room: sampleRooms.buildingStart(), error: null }, global }).text()).not.toContain('by ');
  });
});

describe('voting in Duo', () => {
  it('asks for stars on the player’s own board (IKI-40-R8)', async () => {
    const wrapper = mount(VotingScreen, { props: { room: sampleRooms.duoVoting(), error: null }, global });
    expect(wrapper.get('h1').text()).toBe('Give your stars');
    expect(wrapper.text()).toContain('These are the cards you chose.');
    expect(wrapper.text()).not.toContain('Board 1 of 1');
    expect(wrapper.get('[role="status"]').text()).toBe('1 of 2 players have given their stars');

    await named(wrapper, 'Funniest: Fixing everyone’s wifi')!.trigger('click');
    expect(wrapper.emitted('vote')).toEqual([['funniest', 'c1']]);
  });
});

describe('the gallery of a large group', () => {
  it('shows every board under one timer, with the votes the player has left (IKI-40-R13)', () => {
    const wrapper = mount(GalleryVotingScreen, { props: { room: sampleRooms.galleryVoting(), error: null }, global });
    expect(wrapper.get('h1').text()).toBe('Vote on the boards');
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual(['Ben’s board', 'Cy’s board', 'Di’s board']);
    expect(wrapper.findAll('[role="timer"]')).toHaveLength(1);
    expect(wrapper.text()).toContain('3 funniest and 3 most accurate votes left');
    expect(wrapper.text()).not.toContain('A new vote moves your earliest one');
  });

  it('sends a vote for the card that is pressed, and none for a card the player wrote (IKI-40-R14)', async () => {
    const wrapper = mount(GalleryVotingScreen, { props: { room: sampleRooms.galleryVoting(), error: null }, global });
    await named(wrapper, 'Most accurate: Old maps')!.trigger('click');
    expect(wrapper.emitted('vote')).toEqual([['accurate', 'c21']]);
    expect(named(wrapper, 'Funniest: Napping professionally')!.attributes('disabled')).toBeDefined();
  });

  it('marks the votes given, and says that a new vote moves the earliest once none are left (IKI-40-R13)', () => {
    const wrapper = mount(GalleryVotingScreen, { props: { room: sampleRooms.galleryVotingUsed(), error: null }, global });
    expect(named(wrapper, 'Funniest: Fixing everyone’s wifi')!.attributes('aria-pressed')).toBe('true');
    expect(named(wrapper, 'Most accurate: Fixing everyone’s wifi')!.attributes('aria-pressed')).toBe('false');
    expect(wrapper.text()).toContain('0 funniest and 2 most accurate votes left');
    expect(wrapper.text()).toContain('A new vote moves your earliest one');
  });

  it('lets only the host remove a card', () => {
    expect(named(mount(GalleryVotingScreen, { props: { room: sampleRooms.galleryVoting(), error: null }, global }), 'Remove the card: Old maps')).toBeDefined();
    expect(named(mount(GalleryVotingScreen, { props: { room: sampleRooms.galleryVotingUsed(), error: null }, global }), 'Remove the card: Old maps')).toBeUndefined();
  });
});

describe('the reveal of a large group', () => {
  it('shows the time to the next board, and lets the host pause it or skip ahead (IKI-40-R16)', async () => {
    const wrapper = mount(RevealScreen, { props: { room: sampleRooms.revealLarge() }, global });
    expect(wrapper.find('[role="timer"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('The next board is shown by itself.');

    await named(wrapper, 'Pause')!.trigger('click');
    await named(wrapper, 'Next board')!.trigger('click');
    expect(wrapper.emitted('pause')).toEqual([[true]]);
    expect(wrapper.emitted('next')).toHaveLength(1);
  });

  it('says when it is paused, and lets the host carry on (IKI-40-R16)', async () => {
    const host = mount(RevealScreen, { props: { room: sampleRooms.revealLargePaused() }, global });
    expect(host.find('[role="timer"]').exists()).toBe(false);
    await named(host, 'Carry on')!.trigger('click');
    expect(host.emitted('pause')).toEqual([[false]]);

    const guest = mount(RevealScreen, { props: { room: sampleRooms.revealLargePausedGuest() }, global });
    expect(guest.text()).toContain('Ana has paused the reveal.');
    expect(named(guest, 'Carry on')).toBeUndefined();
    expect(named(guest, 'Next board')).toBeUndefined();
  });

  it('has no timer and no pause in a Standard match', () => {
    const wrapper = mount(RevealScreen, { props: { room: sampleRooms.revealAuthors() }, global });
    expect(wrapper.find('[role="timer"]').exists()).toBe(false);
    expect(named(wrapper, 'Pause')).toBeUndefined();
  });
});

describe('the scores', () => {
  it('show how many cards each player wrote and their points for each card (IKI-40-R23)', () => {
    const wrapper = mount(ScoresScreen, { props: { room: sampleRooms.scoresPerCard(), saved: null }, global });
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(
      ['Rank', 'Player', 'Cards chosen', 'Funniest votes', 'Most accurate votes', 'Total', 'Cards written', 'Points for each card']);
    const first = wrapper.findAll('tbody tr')[0]!;
    expect(first.findAll('td').slice(-2).map((td) => td.text())).toEqual(['12', '2.3']);
    // A player who wrote no card has no figure, not a zero.
    expect(wrapper.findAll('tbody tr')[3]!.findAll('td').slice(-2).map((td) => td.text())).toEqual(['0', '–']);
  });

  it('leave those columns out where the server does not send them', () => {
    const wrapper = mount(ScoresScreen, { props: { room: sampleRooms.scoresWinner(), saved: null }, global });
    expect(wrapper.findAll('thead th')).toHaveLength(6);
  });
});
