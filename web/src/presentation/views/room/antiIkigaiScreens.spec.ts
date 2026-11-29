// Requirements: IKI-60-R1, IKI-60-R2, IKI-60-R3, IKI-60-R4, IKI-60-R5, IKI-60-R6, IKI-60-R9, IKI-60-R11, IKI-60-R12, IKI-60-R13, IKI-60-R14, IKI-18-R2
import { mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { providePorts } from '@/application/ports';
import { useRoomStore } from '@/application/stores/roomStore';
import { useSoloStore } from '@/application/stores/soloStore';
import { saveBoardToSoloGame } from '@/application/useCases/saveBoardToSoloGame';
import { defaultSettings, type CardDto, type RevealedCardDto, type RoomEvent, type RoomSnapshot, type SlotDto } from '@/domain/match/contract';
import { RoomView } from '@/domain/match/roomView';
import type { SoloGame } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import type { Circle } from '@/domain/shared/circle';
import { DemoMatchServer } from '@/infrastructure/demo/demoMatchServer';
import BoardToVoteOn from './BoardToVoteOn.vue';
import BuildingScreen from './BuildingScreen.vue';
import LobbyScreen from './LobbyScreen.vue';
import RevealScreen from './RevealScreen.vue';
import WritingScreen from './WritingScreen.vue';

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', component: { template: '<i />' } }] });
const global = { plugins: [router] };
const order: Circle[] = ['love', 'good', 'needs', 'paid'];
const warning = 'Anti-ikigai cards tease. Play it with people who will laugh.';
const label = 'Anti-ikigai: half the cards say what a player should never do';
const players = [0, 1].map((seat) => ({ playerId: `p${seat}`, displayName: ['Ana', 'Steve'][seat]!, seat, connected: true, ready: false, spectator: false, score: 0 }));
const room = (more: Partial<RoomSnapshot> = {}) => RoomView.fromSnapshot({
  roomCode: 'K7QXM', version: 1, phase: 'Lobby', deadline: null, hostId: 'p0', viewerId: 'p0', settings: { ...defaultSettings, antiIkigai: true }, players,
  progress: [], mySlots: [], myHand: [], choiceLimit: 0, boards: [], voting: null, reveal: null, scores: null, ...more,
});
// Ana's eight slots about Steve in a Duo match: one for each circle, then one anti slot for each circle.
const slots: SlotDto[] = [0, 1].flatMap((half) => order.map((circle, index): SlotDto =>
  ({ slotId: `s${half * 4 + index}`, subjectId: 'p1', circle, text: '', ...(half === 1 ? { anti: true } : {}) })));
const card = (id: number, text: string, circle: Circle, circles: Circle[], anti: boolean): CardDto =>
  ({ cardId: `c${id}`, text, suggestedCircle: circle, circles, authorId: 'p1', ...(anti ? { anti: true } : {}) });
const hand: CardDto[] = [
  card(1, 'Old maps', 'love', ['love', 'good'], false), card(2, 'Running the meeting', 'paid', [], false),
  card(3, 'Small talk in lifts', 'love', ['love', 'good'], true), card(4, 'Karaoke', 'paid', [], true),
];
const field = (wrapper: VueWrapper, starts: string) => {
  const found = wrapper.findAll('label').find((l) => l.text().startsWith(starts));
  return wrapper.find(`[id="${found!.attributes('for')}"]`);
};

describe('the lobby', () => {
  it('offers the host Anti-ikigai as a switch that is off at first (IKI-60-R1)', async () => {
    const wrapper = mount(LobbyScreen, { props: { room: room({ settings: { ...defaultSettings } }), error: null }, global });
    const box = field(wrapper, 'Anti-ikigai');
    expect((box.element as HTMLInputElement).checked).toBe(false);
    expect(wrapper.text()).not.toContain(warning);
    await box.setValue(true);
    expect(wrapper.emitted('updateSettings')).toEqual([[{ ...defaultSettings, antiIkigai: true }]]);
  });

  it('tells everyone that anti cards tease while it is on (IKI-60-R2, IKI-18-R2)', () => {
    const host = mount(LobbyScreen, { props: { room: room(), error: null }, global });
    expect(host.text()).toContain(warning);
    expect((field(host, 'Anti-ikigai').element as HTMLInputElement).checked).toBe(true);
    const guest = mount(LobbyScreen, { props: { room: room({ viewerId: 'p1' }), error: null }, global });
    expect(guest.text()).toContain(warning);
    const rows = Object.fromEntries(guest.findAll('dt').map((dt, index) => [dt.text(), guest.findAll('dd')[index]!.text()]));
    expect(rows[label]).toBe('On');
    expect(guest.findAll('input[type="checkbox"]')).toHaveLength(0);
  });
});

describe('writing', () => {
  const writing = () => mount(WritingScreen, { props: { room: room({ phase: 'Writing', variant: 'Duo', mySlots: slots }) }, global });

  it('asks the anti question under the anti name of the circle, marked Anti (IKI-60-R4)', () => {
    const asked = writing().findAll('.slot').map((slot) => slot.text());
    expect(asked).toEqual([
      'What you loveWhat does Steve love doing?', 'What you are good atWhat is Steve really good at?',
      'What the world needsWhat does the world need from Steve?', 'What you can be paid forWhat could Steve be paid for?',
      'What you hateAntiWhat does Steve hate doing?', 'What you are bad atAntiWhat is Steve hopeless at?',
      'What the world does not needAntiWhat does the world not need from Steve?', 'What nobody would pay you forAntiWhat would nobody pay Steve for?',
    ]);
  });

  it('asks no question twice (IKI-60-R3)', () => {
    const questions = writing().findAll('.slot label').map((l) => l.text());
    expect(new Set(questions).size).toBe(8);
  });

  it('marks nothing as Anti in a match without anti slots (IKI-60-R14)', () => {
    const plain = slots.map(({ anti: _anti, ...slot }) => slot);
    const wrapper = mount(WritingScreen, { props: { room: room({ phase: 'Writing', variant: 'Duo', mySlots: plain, settings: { ...defaultSettings } }) }, global });
    expect(wrapper.text()).not.toContain('Anti');
    expect(wrapper.text()).not.toContain('hate');
  });
});

describe('building', () => {
  const building = () => mount(BuildingScreen, { props: { room: room({ phase: 'Building', variant: 'Duo', myHand: hand, choiceLimit: 2 }), error: null }, global });

  it('shows the anti cards apart, under "Your anti-ikigai", with the anti names on their toggles (IKI-60-R6)', () => {
    const wrapper = building();
    const apart = wrapper.find('.anti-hand');
    expect(apart.find('h2').text()).toBe('Your anti-ikigai');
    expect(apart.findAll('li h3').map((h) => h.text())).toEqual(['Small talk in liftsAnti', 'KaraokeAnti']);
    expect(apart.findAll('li')[0]!.findAll('button[aria-pressed]').map((b) => b.text())).toEqual(
      ['What you hate✓', 'What you are bad at✓', 'What the world does not need✓', 'What nobody would pay you for✓']);
    const others = wrapper.findAll('.hand')[0]!;
    expect(others.findAll('li h3').map((h) => h.text())).toEqual(['Old maps', 'Running the meeting']);
    expect(others.findAll('li')[0]!.findAll('button[aria-pressed]')[0]!.text()).toBe('What you love✓');
  });

  it('asks for an anti card to be placed like any other (IKI-60-R7)', async () => {
    const wrapper = building();
    await wrapper.find('.anti-hand').findAll('li')[1]!.findAll('button[aria-pressed]')[3]!.trigger('click');
    expect(wrapper.emitted('place')).toEqual([['c4', ['paid']]]);
  });

  it('draws a second diagram for the anti cards chosen (IKI-60-R6, IKI-60-R12)', () => {
    const wrapper = building();
    const diagrams = wrapper.findAll('svg.diagram');
    expect(diagrams).toHaveLength(2);
    expect(diagrams[1]!.attributes('aria-label')).toBe('The anti-ikigai diagram');
    expect(diagrams[1]!.find('[aria-label^="Anti-passion"]').attributes('aria-label')).toBe('Anti-passion: 1 card');
    expect(diagrams[0]!.find('[aria-label^="Passion"]').attributes('aria-label')).toBe('Passion: 1 card');
    expect(diagrams[1]!.text()).toContain('Anti-ikigai');
  });

  it('shows one list and one diagram where no anti card was written (IKI-60-R14)', () => {
    const wrapper = mount(BuildingScreen, { props: { room: room({ phase: 'Building', variant: 'Duo', myHand: hand.filter((c) => !c.anti), choiceLimit: 1 }), error: null }, global });
    expect(wrapper.find('.anti-hand').exists()).toBe(false);
    expect(wrapper.findAll('svg.diagram')).toHaveLength(1);
  });
});

describe('voting', () => {
  it('shows anti cards on the board with the others, marked Anti, and they can be voted for (IKI-60-R9)', async () => {
    const board = { subjectId: 'p0', cards: [hand[0]!, hand[2]!], boardNumber: 1, boardCount: 1, votersDone: 0, votersExpected: 2, myVotes: { funniest: null, accurate: null }, myCardIds: [] };
    const wrapper = mount(BoardToVoteOn, { props: { board, host: false, nameOf: () => 'Steve' }, global });
    expect(wrapper.findAll('.words').map((w) => w.text())).toEqual(['Old maps', 'Small talk in liftsAnti']);
    await wrapper.findAll('li')[1]!.find('button.vote').trigger('click');
    expect(wrapper.emitted('vote')).toEqual([['funniest', 'c3']]);
  });
});

describe('the reveal', () => {
  const revealed = (cards: CardDto[]): RevealedCardDto[] => cards.map((c) => ({ ...c, funniestVotes: 1, accurateVotes: 0 }));
  const reveal = (cards: CardDto[]) => mount(RevealScreen, {
    props: { room: room({ phase: 'Reveal', variant: 'Duo', reveal: { subjectId: 'p0', cards: revealed(cards), boardNumber: 1, boardCount: 2 } }) }, global,
  });

  it('shows the ikigai diagram and the anti-ikigai diagram, each with its own cards (IKI-60-R11)', () => {
    const wrapper = reveal([hand[0]!, hand[2]!]);
    expect(wrapper.findAll('svg.diagram')).toHaveLength(2);
    expect(wrapper.find('.anti-title').text()).toBe('Ana’s anti-ikigai');
    const lists = wrapper.findAll('.list');
    expect(lists[0]!.findAll('.words').map((w) => w.text())).toEqual(['Old maps']);
    expect(lists[1]!.findAll('.words').map((w) => w.text())).toEqual(['Small talk in lifts']);
  });

  it('names the regions of the anti diagram by their anti names (IKI-60-R12)', () => {
    const all: Circle[] = ['love', 'good', 'needs', 'paid'];
    const wrapper = reveal([
      card(1, 'A', 'love', ['love', 'good'], true), card(2, 'B', 'love', ['love', 'needs'], true), card(3, 'C', 'good', ['good', 'paid'], true),
      card(4, 'D', 'paid', ['needs', 'paid'], true), card(5, 'E', 'love', all, true),
    ]);
    expect(wrapper.findAll('.anti-board .where').map((w) => w.text())).toEqual(['Anti-passion', 'Anti-mission', 'Anti-profession', 'Anti-vocation', 'Anti-ikigai']);
    expect(wrapper.find('.anti-board [aria-label^="Anti-ikigai"]').attributes('aria-label')).toBe('Anti-ikigai: 1 card');
  });

  it('shows one diagram where the board has no anti card (IKI-60-R14)', () => {
    const wrapper = reveal([hand[0]!]);
    expect(wrapper.findAll('svg.diagram')).toHaveLength(1);
    expect(wrapper.find('.anti-title').exists()).toBe(false);
  });
});

describe('saving a board to the solo game', () => {
  it('leaves the anti cards out (IKI-60-R13)', () => {
    setActivePinia(createPinia());
    let saved: SoloGame | null = null;
    providePorts({ soloGames: { load: () => saved, save: (game) => { saved = game; }, remove: () => { saved = null; } }, random: seeded(1) });
    const board = [card(1, 'Old maps', 'love', ['love'], false), card(2, 'Karaoke', 'paid', ['paid'], true), card(3, 'Running the meeting', 'paid', ['paid'], false)];
    useRoomStore().replace(room({ phase: 'Scores', boards: [{ subjectId: 'p0', cards: board, submitted: true }] }));
    expect(saveBoardToSoloGame()).toBe(2);
    expect(useSoloStore().game!.cards.map((c) => c.text.value)).toEqual(['Old maps', 'Running the meeting']);
  });
});

describe('the demo stand-in', () => {
  const start = async (antiIkigai: boolean) => {
    const events: RoomEvent[] = [];
    const server = new DemoMatchServer({ random: seeded(5), now: () => new Date(0), scheduler: { after: () => () => undefined } });
    server.onEvent((event) => events.push(event));
    await server.createRoom('Ana');
    for (let bots = 0; bots < 3; bots++) server.addSimulatedPlayer();
    expect((await server.updateSettings({ ...defaultSettings, antiIkigai })).ok).toBe(true);
    expect((await server.startMatch()).ok).toBe(true);
    return { server, events };
  };
  const assigned = (events: RoomEvent[]) => events.flatMap((e) => (e.type === 'SlotsAssigned' ? e.slots : []));

  it('makes the last half of the slots about each subject anti slots while Anti-ikigai is on (IKI-60-R3)', async () => {
    const { events } = await start(true);
    const mine = assigned(events);
    expect(mine).toHaveLength(12);
    for (const subject of new Set(mine.map((slot) => slot.subjectId)))
      expect(mine.filter((slot) => slot.subjectId === subject).map((slot) => slot.anti ?? false)).toEqual([false, false, true, true]);
  });

  it('deals anti cards with their mark (IKI-60-R5)', async () => {
    const { server, events } = await start(true);
    server.jumpTo('Building');
    const dealt = events.flatMap((e) => (e.type === 'RoomSnapshot' && e.snapshot.phase === 'Building' ? e.snapshot.myHand : []));
    expect(dealt).toHaveLength(12);
    expect(dealt.filter((c) => c.anti)).toHaveLength(6);
  });

  it('makes no anti slot while Anti-ikigai is off (IKI-60-R14)', async () => {
    const { events } = await start(false);
    expect(assigned(events).some((slot) => slot.anti)).toBe(false);
  });
});
