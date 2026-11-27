// Requirements: IKI-17-R2, IKI-17-R3, IKI-17-R6, IKI-18-R1, IKI-18-R2, IKI-18-R4, IKI-18-R8, IKI-19-R3, IKI-19-R4, IKI-19-R6, IKI-19-R7,
// IKI-20-R2, IKI-20-R5, IKI-20-R6, IKI-20-R10, IKI-21-R2, IKI-21-R6, IKI-21-R7, IKI-23-R2, IKI-23-R3, IKI-23-R4, IKI-23-R5, IKI-25-R6,
// IKI-25-R12, IKI-26-R6, IKI-40-R2
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { sampleRooms } from '@/application/queries/sampleRooms';
import IkigaiDiagram from '../../components/IkigaiDiagram.vue';
import BuildingScreen from './BuildingScreen.vue';
import CreateJoinScreen from './CreateJoinScreen.vue';
import LobbyScreen from './LobbyScreen.vue';
import RevealScreen from './RevealScreen.vue';
import ScoresScreen from './ScoresScreen.vue';
import VotingScreen from './VotingScreen.vue';
import WritingScreen from './WritingScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const global = { plugins: [router] };
const named = (wrapper: VueWrapper, name: string) => wrapper.findAll('button, a').find((b) => b.text() === name || b.attributes('aria-label') === name);
const field = (wrapper: VueWrapper, label: string) => {
  const found = wrapper.findAll('label').find((l) => l.text().startsWith(label));
  return wrapper.find(`[id="${found!.attributes('for')}"]`);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('create or join', () => {
  it('creates a room with a name, and joins one with a code and a name (IKI-17-R3)', async () => {
    const wrapper = mount(CreateJoinScreen, { props: { error: null }, attachTo: document.body });
    await vi.runAllTimersAsync();
    expect(document.activeElement).toBe(wrapper.findAll('input')[0]!.element);
    await wrapper.findAll('input')[0]!.setValue('Kev');
    await wrapper.findAll('form')[0]!.trigger('submit');
    await field(wrapper, 'Room code').setValue(' k7qxm ');
    await wrapper.findAll('input')[2]!.setValue('Sam');
    await wrapper.findAll('form')[1]!.trigger('submit');
    expect(wrapper.emitted('create')).toEqual([['Kev']]);
    expect(wrapper.emitted('join')).toEqual([[' k7qxm ', 'Sam']]);
    wrapper.unmount();
  });

  it('asks only for a name when it was opened from a room’s link (IKI-17-R3)', async () => {
    const wrapper = mount(CreateJoinScreen, { props: { code: 'K7QXM', error: null } });
    expect(wrapper.find('h1').text()).toBe('Join room K7QXM');
    expect(wrapper.findAll('input')).toHaveLength(1);
    await wrapper.find('input').setValue('Sam');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('join')).toEqual([['K7QXM', 'Sam']]);
  });

  it('explains a refusal in plain words (IKI-17-R6)', () => {
    const wrapper = mount(CreateJoinScreen, { props: { code: 'K7QXM', error: { errorCode: 'NameTaken', message: '' } } });
    expect(wrapper.find('[role="alert"]').text()).toBe('Someone in the room already has that name. Choose another.');
    expect(mount(CreateJoinScreen, { props: { error: { errorCode: 'RoomNotFound', message: '' }, errorOn: 'join' } }).find('[role="alert"]').text())
      .toBe('There is no room with that code. Check the code and try again.');
  });

  it('says who will see what is written and when rooms are deleted (IKI-25-R12)', () => {
    expect(mount(CreateJoinScreen, { props: { error: null } }).text()).toContain('The people in the room will see what you write. Rooms are deleted after 24 hours.');
  });
});

describe('the lobby', () => {
  it('shows the code, a link to share, the players, the host and who is away (IKI-17-R2, IKI-18-R1)', () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyHost(), error: null }, global });
    expect(wrapper.find('.code').text()).toBe('K7QXM');
    expect(wrapper.find('.link').text()).toMatch(/\/room\/K7QXM$/);
    expect(named(wrapper, 'Copy link')).toBeDefined();
    const rows = wrapper.findAll('.players li').map((li) => li.text());
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain('Ana');
    expect(rows[0]).toContain('host');
    expect(rows[0]).toContain('you');
    expect(rows[2]).toContain('away');
    expect(rows[1]).toContain('connected');
  });

  it('says how many cards everyone writes and receives, and which game it is (IKI-18-R8, IKI-40-R2)', () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyGuest(), error: null }, global });
    expect(wrapper.text()).toContain('Everyone writes 12 cards and receives 12.');
    expect(wrapper.text()).toContain('Standard game');
    expect(mount(LobbyScreen, { props: { room: sampleRooms.lobbyFull(), error: null }, global }).text()).toContain('Large group game');
  });

  it('disables Start for a host on their own, and says why (IKI-18-R4)', async () => {
    const alone = mount(LobbyScreen, { props: { room: sampleRooms.lobbyAlone(), error: null }, global });
    expect(named(alone, 'Need at least 2 players')!.attributes('disabled')).toBeDefined();
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyHost(), error: null }, global });
    await named(wrapper, 'Start match')!.trigger('click');
    expect(wrapper.emitted('start')).toHaveLength(1);
  });

  it('lets the host change settings and remove a player (IKI-18-R2)', async () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyHost(), error: null }, global });
    await field(wrapper, 'Writing time').setValue('8');
    await field(wrapper, 'Writing time').setValue('12');
    await field(wrapper, 'Show who wrote').setValue(false);
    await named(wrapper, 'Remove Ben')!.trigger('click');
    const sent = wrapper.emitted('updateSettings')!.map(([settings]) => settings as { writingMinutes: number; showAuthors: boolean });
    expect(sent.map((s) => [s.writingMinutes, s.showAuthors])).toEqual([[8, true], [6, false]]);
    expect((field(wrapper, 'Writing time').element as HTMLInputElement).value).toBe('6');
    expect(wrapper.emitted('removePlayer')).toEqual([['p1']]);
    expect(named(wrapper, 'Remove Ana')).toBeUndefined();
  });

  it('shows a guest the settings read-only, with nothing to start or remove (IKI-18-R2)', () => {
    const wrapper = mount(LobbyScreen, { props: { room: sampleRooms.lobbyGuest(), error: null }, global });
    expect(wrapper.findAll('input, select')).toHaveLength(0);
    expect(wrapper.find('dl').text()).toContain('Half their hand');
    expect(named(wrapper, 'Start match')).toBeUndefined();
    expect(wrapper.findAll('button').some((b) => (b.attributes('aria-label') ?? '').startsWith('Remove'))).toBe(false);
    expect(wrapper.text()).toContain('Waiting for Ana to start the match.');
  });
});

describe('the writing round', () => {
  it('groups the slots by subject, each with its circle, a question with the name and a text field (IKI-19-R3)', () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingStart() }, global });
    expect(wrapper.findAll('legend').map((l) => l.text())).toEqual(['About Ben', 'About Cy', 'About Di']);
    const first = wrapper.find('fieldset');
    expect(first.findAll('label').map((l) => l.text())).toEqual([
      'What does Ben love doing?', 'What is Ben really good at?', 'What does the world need from Ben?', 'What could Ben be paid for?']);
    expect(first.findAll('input')).toHaveLength(4);
    expect(first.find('input').attributes('maxlength')).toBe('80');
    expect(wrapper.find('[role="timer"]').text()).toMatch(/^\d:\d\d left$/);
  });

  it('sends what was typed one second after the typing stops, and once (IKI-19-R4)', async () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingStart() }, global });
    const input = wrapper.find('input');
    await input.setValue('Danc');
    vi.advanceTimersByTime(600);
    await input.setValue('Dancing');
    vi.advanceTimersByTime(999);
    expect(wrapper.emitted('save')).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(wrapper.emitted('save')).toEqual([['s0', 'Dancing']]);
    await input.trigger('blur');
    expect(wrapper.emitted('save')).toHaveLength(1);
  });

  it('sends at once when the field is left, and whatever is unsent when the round ends (IKI-19-R4)', async () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingStart() }, global });
    const inputs = wrapper.findAll('input');
    await inputs[0]!.setValue('Dancing');
    await inputs[0]!.trigger('blur');
    expect(wrapper.emitted('save')).toEqual([['s0', 'Dancing']]);
    await inputs[1]!.setValue('Maps');
    const emitted = wrapper.emitted();
    wrapper.unmount();
    expect(emitted.save).toEqual([['s0', 'Dancing'], ['s1', 'Maps']]);
  });

  it('shows everyone’s progress as counts and never their words (IKI-19-R6)', () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingPartWay() }, global });
    const rows = wrapper.findAll('.list li');
    expect(rows[1]!.find('strong').text()).toBe('Ben');
    expect(rows[1]!.find('.amount').text()).toBe('12 of 12 written');
    expect(rows[1]!.find('.state').text()).toBe('✓ ready');
    expect(rows[2]!.find('.amount').text()).toBe('5 of 12 written');
    expect(rows[2]!.find('.state').text()).toBe('');
    expect(wrapper.find('.side').text()).not.toContain('wifi');
  });

  it('lets the author say they are ready, and change their mind (IKI-19-R7)', async () => {
    const wrapper = mount(WritingScreen, { props: { room: sampleRooms.writingStart() }, global });
    await named(wrapper, 'I am ready')!.trigger('click');
    expect(wrapper.emitted('ready')).toEqual([[true]]);
    const ready = mount(WritingScreen, { props: { room: sampleRooms.writingReady() }, global });
    await named(ready, 'I am not ready yet')!.trigger('click');
    expect(ready.emitted('ready')).toEqual([[false]]);
    expect(ready.findAll('input').every((i) => i.attributes('disabled') === undefined)).toBe(true);
  });
});

describe('the building round', () => {
  it('shows the hand with a hint of each card’s circle and the four toggles all off (IKI-20-R2)', () => {
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.buildingStart(), error: null }, global });
    expect(wrapper.findAll('.hand li')).toHaveLength(12);
    const first = wrapper.find('.hand li');
    expect(first.text()).toContain('Fixing everyone’s wifi');
    expect(first.find('.hint').text()).toContain('What you love');
    expect(first.findAll('button[aria-pressed]')).toHaveLength(4);
    expect(wrapper.findAll('[aria-pressed="true"]')).toHaveLength(0);
    expect(wrapper.text()).toContain('6 of 6 choices left');
    expect(wrapper.text()).not.toMatch(/by (Ben|Cy|Di)/);
  });

  it('asks to place a card in the circles switched on, and to clear it (IKI-20-R3)', async () => {
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.buildingPartWay(), error: null }, global });
    const cards = wrapper.findAll('.hand li');
    await cards[3]!.findAll('button[aria-pressed]')[2]!.trigger('click');
    await cards[1]!.findAll('button[aria-pressed]')[0]!.trigger('click');
    expect(wrapper.emitted('place')).toEqual([['c4', ['needs']], ['c2', ['good']]]);
  });

  it('previews the diagram with the solo diagram component, and counts the choices left (IKI-20-R6, IKI-26-R6)', () => {
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.buildingPartWay(), error: null }, global });
    const diagram = wrapper.findComponent(IkigaiDiagram);
    expect(diagram.exists()).toBe(true);
    expect(diagram.find('[aria-label="Ikigai: 1 card"]').exists()).toBe(true);
    expect(diagram.find('[aria-label="Passion: 1 card"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('3 of 6 choices left');
  });

  it('says how many choices are in use when the limit is reached (IKI-20-R5)', () => {
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.buildingLimit(), error: { errorCode: 'ChoiceLimitReached', message: '' } }, global });
    expect(wrapper.find('[role="alert"]').text()).toBe('You have used all 6 of your choices. Clear a card to choose another.');
    expect(wrapper.text()).toContain('0 of 6 choices left');
  });

  it('locks the toggles once the board is submitted', async () => {
    const open = mount(BuildingScreen, { props: { room: sampleRooms.buildingLimit(), error: null }, global });
    await named(open, 'Submit my board')!.trigger('click');
    expect(open.emitted('submit')).toHaveLength(1);
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.buildingSubmitted(), error: null }, global });
    expect(wrapper.findAll('.hand button[aria-pressed]').every((b) => b.attributes('disabled') !== undefined)).toBe(true);
    expect(named(wrapper, 'Submit my board')).toBeUndefined();
    expect(wrapper.text()).toContain('Your board is in. Waiting for the others.');
  });

  it('says so when no cards were written about the player (IKI-20-R10)', () => {
    const wrapper = mount(BuildingScreen, { props: { room: sampleRooms.buildingEmptyHand(), error: null }, global });
    expect(wrapper.text()).toContain('No cards were written about you this time');
    expect(named(wrapper, 'Submit my board')).toBeUndefined();
  });
});

describe('the voting round', () => {
  it('shows whose board it is, the cards with no authors, the time left and no tallies (IKI-21-R2, IKI-21-R7)', () => {
    const wrapper = mount(VotingScreen, { props: { room: sampleRooms.votingOpen(), error: null }, global });
    expect(wrapper.find('h1').text()).toBe('Vote on Ben’s board');
    expect(wrapper.text()).toContain('Board 2 of 4');
    expect(wrapper.findAll('.cards li')).toHaveLength(6);
    expect(wrapper.find('[role="timer"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('1 of 4 players have voted');
    expect(wrapper.text()).not.toMatch(/\d+ (funniest|most accurate)/);
    expect(wrapper.text()).not.toMatch(/by (Ben|Cy|Di)/);
  });

  it('asks for a vote in each category, and marks the card voted for (IKI-21-R3)', async () => {
    const wrapper = mount(VotingScreen, { props: { room: sampleRooms.votingOpen(), error: null }, global });
    await named(wrapper, 'Funniest: Fixing everyone’s wifi')!.trigger('click');
    await named(wrapper, 'Most accurate: Alphabetising spices')!.trigger('click');
    expect(wrapper.emitted('vote')).toEqual([['funniest', 'c1'], ['accurate', 'c3']]);
    const voted = mount(VotingScreen, { props: { room: sampleRooms.votingVoted(), error: null }, global });
    expect(voted.findAll('[aria-pressed="true"]').map((b) => b.attributes('aria-label'))).toEqual(['Funniest: Fixing everyone’s wifi', 'Most accurate: Alphabetising spices']);
  });

  it('does not let the player vote for a card they wrote, and says which those are (IKI-21-R5)', () => {
    const wrapper = mount(VotingScreen, { props: { room: sampleRooms.votingOpen(), error: null }, global });
    expect(named(wrapper, 'Funniest: Napping professionally')!.attributes('disabled')).toBeDefined();
    expect(named(wrapper, 'Funniest: Fixing everyone’s wifi')!.attributes('disabled')).toBeUndefined();
    expect(wrapper.findAll('.cards li')[1]!.text()).toContain('You wrote this');
  });

  it('says so when the player wrote every card on the board (IKI-21-R6)', () => {
    const wrapper = mount(VotingScreen, { props: { room: sampleRooms.votingWroteAll(), error: null }, global });
    expect(wrapper.text()).toContain('You wrote all of these');
    expect(wrapper.findAll('.vote').every((b) => b.attributes('disabled') !== undefined)).toBe(true);
  });

  it('lets only the host remove a card', async () => {
    const host = mount(VotingScreen, { props: { room: sampleRooms.votingOpen(), error: null }, global });
    await named(host, 'Remove the card: Fixing everyone’s wifi')!.trigger('click');
    expect(host.emitted('removeCard')).toEqual([['c1']]);
    const guest = mount(VotingScreen, { props: { room: sampleRooms.votingGuest(), error: null }, global });
    expect(guest.findAll('button').some((b) => b.text() === 'Remove card')).toBe(false);
  });
});

describe('the reveal', () => {
  it('shows the subject’s diagram with the solo diagram component, and each card with its region, votes and author (IKI-23-R2, IKI-26-R6)', () => {
    const wrapper = mount(RevealScreen, { props: { room: sampleRooms.revealAuthors() }, global });
    expect(wrapper.find('h1').text()).toBe('Ana’s ikigai');
    expect(wrapper.findComponent(IkigaiDiagram).find('[aria-label="Ikigai: 1 card"]').exists()).toBe(true);
    const cards = wrapper.findAll('.list li').map((li) => li.text().replace(/\s+/g, ' '));
    expect(cards).toHaveLength(6);
    expect(cards[0]).toContain('Fixing everyone’s wifi');
    expect(cards[0]).toContain('Ikigai');
    expect(cards[0]).toContain('0 funniest · 2 most accurate · by Ben');
    expect(cards[1]).toContain('3 funniest · 0 most accurate · by Cy');
    expect(cards[5]).toContain('Loved and paid');
  });

  it('shows no author where the room does not show them (IKI-23-R2)', () => {
    const wrapper = mount(RevealScreen, { props: { room: sampleRooms.revealNoAuthors() }, global });
    expect(wrapper.text()).not.toMatch(/by (Ben|Cy|Di)/);
    expect(wrapper.text()).toContain('3 funniest · 0 most accurate');
  });

  it('lists the cards of a region when it is chosen on the diagram', async () => {
    const wrapper = mount(RevealScreen, { props: { room: sampleRooms.revealAuthors() }, global });
    await wrapper.find('[aria-label="Passion: 1 card"]').trigger('keydown', { key: 'Enter' });
    expect(wrapper.find('.panel h2').text()).toBe('Passion');
    expect(wrapper.findAll('.list li')).toHaveLength(1);
    expect(wrapper.find('.list').text()).toContain('Napping professionally');
  });

  it('gives the host Next, and See the scores on the last board (IKI-23-R3)', async () => {
    const host = mount(RevealScreen, { props: { room: sampleRooms.revealAuthors() }, global });
    await named(host, 'Next board')!.trigger('click');
    expect(host.emitted('next')).toHaveLength(1);
    const guest = mount(RevealScreen, { props: { room: sampleRooms.revealGuestLastBoard() }, global });
    expect(named(guest, 'Next board')).toBeUndefined();
    expect(named(guest, 'See the scores')).toBeUndefined();
    expect(guest.text()).toContain('Waiting for Ana to show the next board.');
  });

  it('says so when the subject chose no cards', () => {
    expect(mount(RevealScreen, { props: { room: sampleRooms.revealNoCards() }, global }).text()).toContain('Ben chose no cards.');
  });
});

describe('the scores', () => {
  it('shows the leaderboard with three sub-totals, the winner and the two awards (IKI-23-R4)', () => {
    const wrapper = mount(ScoresScreen, { props: { room: sampleRooms.scoresWinner(), saved: null }, global });
    expect(wrapper.find('.winner').text()).toBe('Ben wins!');
    const rows = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((cell) => cell.text().replace(/\s+/g, ' ')));
    expect(rows.map((r) => [r[0], r[1], r[5]])).toEqual([['1', 'Ben', '27'], ['2', 'Cy', '21'], ['3', 'Ana you', '18'], ['4', 'Di', '9']]);
    for (const r of rows) expect(Number(r[2]) + Number(r[3]) + Number(r[4])).toBe(Number(r[5]));
    expect(wrapper.text()).toContain('“Napping professionally”, about Ana (3 votes), by Cy');
    expect(wrapper.text()).toContain('“Old maps”, about Ben (2 votes), by Di');
  });

  it('names every winner of a tie, with the same rank', () => {
    const wrapper = mount(ScoresScreen, { props: { room: sampleRooms.scoresTie(), saved: null }, global });
    expect(wrapper.find('.winner').text()).toBe('Ben and Cy win!');
    expect(wrapper.findAll('tbody tr').map((tr) => tr.find('td').text())).toEqual(['1', '1', '3', '3']);
  });

  it('offers the player their own diagram to print and to save to their solo game (IKI-23-R5, IKI-23-R6)', async () => {
    const wrapper = mount(ScoresScreen, { props: { room: sampleRooms.scoresWinner(), saved: null }, global });
    expect(wrapper.findComponent(IkigaiDiagram).find('[aria-label="Ikigai: 1 card"]').exists()).toBe(true);
    expect(named(wrapper, 'Print')).toBeDefined();
    await named(wrapper, 'Save to my solo game')!.trigger('click');
    expect(wrapper.emitted('saveToSolo')).toHaveLength(1);
    const saved = mount(ScoresScreen, { props: { room: sampleRooms.scoresWinner(), saved: 6 }, global });
    expect(saved.find('[role="status"]').text()).toContain('Saved 6 cards to your solo game.');
    expect(named(saved, 'Save to my solo game')!.attributes('disabled')).toBeDefined();
  });

  it('gives Play again to the host only, and nothing to save to a player with no board', async () => {
    const host = mount(ScoresScreen, { props: { room: sampleRooms.scoresWinner(), saved: null }, global });
    await named(host, 'Play again')!.trigger('click');
    expect(host.emitted('playAgain')).toHaveLength(1);
    const guest = mount(ScoresScreen, { props: { room: sampleRooms.scoresGuestNoBoard(), saved: null }, global });
    expect(named(guest, 'Play again')).toBeUndefined();
    expect(named(guest, 'Save to my solo game')).toBeUndefined();
    expect(guest.text()).toContain('You chose no cards in this match.');
  });
});

describe('text a player wrote', () => {
  it('is shown as the words typed, and makes no element (IKI-25-R6)', () => {
    const markup = '<img src=x onerror=alert(1)>';
    const room = sampleRooms.revealAuthors();
    const hacked = room.apply({ type: 'BoardRevealed', version: room.version, board: { ...room.reveal!, cards: [{ ...room.reveal!.cards[0]!, text: markup }] } })!;
    const wrapper = mount(RevealScreen, { props: { room: hacked }, global });
    expect(wrapper.text()).toContain(markup);
    expect(wrapper.find('img').exists()).toBe(false);
  });
});
