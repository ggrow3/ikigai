// The sample data the gallery shows each built screen with (IKI-51-R10, IKI-51-R11): its empty, typical and full
// states where it has them.
import type { Component } from 'vue';
import { sampleFinalCut } from '@/application/queries/finalCut';
import { sampleRooms } from '@/application/queries/sampleRooms';
import { sampleResults } from '@/application/queries/soloResults';
import { sampleVoyages } from '@/application/queries/voyage';
import type { Circle } from '@/domain/shared/circle';
import BuildingScreen from '../views/room/BuildingScreen.vue';
import CreateJoinScreen from '../views/room/CreateJoinScreen.vue';
import LobbyScreen from '../views/room/LobbyScreen.vue';
import RevealScreen from '../views/room/RevealScreen.vue';
import ScoresScreen from '../views/room/ScoresScreen.vue';
import GalleryVotingScreen from '../views/room/GalleryVotingScreen.vue';
import VotingScreen from '../views/room/VotingScreen.vue';
import WritingScreen from '../views/room/WritingScreen.vue';
import ArrivalScreen from '../views/solo/ArrivalScreen.vue';
import CameBackScreen from '../views/solo/CameBackScreen.vue';
import DockScreen from '../views/solo/DockScreen.vue';
import FinalCutScreen from '../views/solo/FinalCutScreen.vue';
import FriendAnswerScreen from '../views/solo/FriendAnswerScreen.vue';
import FriendPassScreen from '../views/solo/FriendPassScreen.vue';
import FriendReviewScreen from '../views/solo/FriendReviewScreen.vue';
import IslandScreen from '../views/solo/IslandScreen.vue';
import ResultsScreen from '../views/solo/ResultsScreen.vue';
import SortingScreen from '../views/solo/SortingScreen.vue';
import StartScreen from '../views/solo/StartScreen.vue';

export interface GalleryState {
  name: string;
  component: Component;
  props: Record<string, unknown>;
}

const none = { love: 0, good: 0, needs: 0, paid: 0 };

const everyRegion: Circle[][] = Array.from({ length: 15 }, (_, i) => (['love', 'good', 'needs', 'paid'] as Circle[]).filter((_, bit) => (i + 1) & (1 << bit)));
const typical = sampleResults([
  { text: 'Teaching someone a skill', circles: ['love', 'good', 'needs', 'paid'] },
  { text: 'Cooking for other people', circles: ['love', 'good'] },
  { text: 'Solving a tricky puzzle', circles: ['love', 'good'] },
  { text: 'Making my sister laugh', circles: ['love', 'good'], source: 'friend' },
  { text: 'Looking after the allotment', circles: ['love', 'needs'], source: 'own' },
  { text: 'Fixing what is broken', circles: ['good', 'paid'] },
  { text: 'Explaining complicated ideas simply', circles: ['love', 'good', 'needs'] },
  { text: 'Planning a big event', circles: ['good', 'needs', 'paid'] },
  { text: 'Playing music', circles: ['love', 'paid'], source: 'prompt' },
  { text: 'Long walks', circles: ['love'] },
  { text: 'Spreadsheets', circles: ['paid'] },
]);

// The voyage (IKI-62) is shown under the screens it stands beside: its dock and islands with the sorting of a card,
// and its arrival with the results.
const voyages = sampleVoyages();

export const galleryStates: Record<string, GalleryState[]> = {
  start: [
    { name: 'No saved game', component: StartScreen, props: { savedCards: null } },
    { name: 'A saved game with 19 cards kept', component: StartScreen, props: { savedCards: 19 } },
    { name: 'A saved game with 1 card kept', component: StartScreen, props: { savedCards: 1 } },
    { name: 'A voyage under way, 9 cards aboard', component: StartScreen, props: { savedCards: 0, aboard: 9 } },
  ],
  sorting: [
    { name: 'Voyage: the dock, nothing aboard', component: DockScreen, props: { dock: voyages.dockEmpty } },
    { name: 'Voyage: the dock, ready to cast off, with two own cards and a question', component: DockScreen,
      props: { dock: voyages.dockReady, idea: 'What do you lose track of time doing?' } },
    { name: 'Voyage: the dock, the ship full', component: DockScreen, props: { dock: voyages.dockFull } },
    { name: 'Voyage: the first card of the first island', component: IslandScreen, props: { island: voyages.islandFirst } },
    { name: 'Voyage: part way through the third island', component: IslandScreen, props: { island: voyages.islandLater } },
    { name: 'Voyage: an island finished', component: IslandScreen, props: { island: voyages.islandDone } },
    { name: 'Voyage: the last island finished', component: IslandScreen, props: { island: voyages.islandLast } },
    { name: 'Voyage: the card that came back', component: CameBackScreen, props: { card: voyages.cameBack.card, circles: voyages.cameBack.circles } },
    { name: 'First card, nothing kept', component: SortingScreen,
      props: { position: 0, total: 20, item: { kind: 'deck', text: 'Fixing what is broken' }, keptIn: none, keptCards: 0 } },
    { name: 'Part way through', component: SortingScreen,
      props: { position: 11, total: 45, item: { kind: 'deck', text: 'Explaining complicated ideas simply' }, keptIn: { love: 3, good: 5, needs: 2, paid: 4 }, keptCards: 8 } },
    { name: 'The longest card text', component: SortingScreen,
      props: { position: 3, total: 20, item: { kind: 'deck', text: 'Supercalifragilisticexpialidocious and other very long words that fill the card' }, keptIn: { love: 12, good: 10, needs: 11, paid: 10 }, keptCards: 14 } },
    { name: 'A prompt card', component: SortingScreen,
      props: { position: 5, total: 20, item: { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' }, keptIn: { love: 1, good: 2, needs: 0, paid: 1 }, keptCards: 3 } },
    { name: 'Deck finished', component: SortingScreen,
      props: { position: 20, total: 20, item: null, keptIn: { love: 6, good: 7, needs: 4, paid: 5 }, keptCards: 12 } },
    { name: 'Deck finished with nothing kept', component: SortingScreen,
      props: { position: 20, total: 20, item: null, keptIn: none, keptCards: 0 } },
    { name: 'A duel', component: SortingScreen,
      props: { position: 4, total: 20, item: { kind: 'deck', text: 'Making music' }, duel: ['Making music', 'Fixing what is broken'], keptIn: { love: 1, good: 2, needs: 0, paid: 1 }, keptCards: 3, canUndo: true } },
    { name: 'A duel of the longest cards', component: SortingScreen,
      props: { position: 30, total: 45, item: { kind: 'deck', text: 'x' }, keptIn: { love: 12, good: 10, needs: 11, paid: 10 }, keptCards: 20, canUndo: true,
        duel: ['Supercalifragilisticexpialidocious and other very long words that fill the card', 'Explaining complicated ideas simply to people who are new to them, every day'] } },
    { name: 'The chosen card, to be sorted', component: SortingScreen,
      props: { position: 4, total: 20, item: { kind: 'deck', text: 'Fixing what is broken' }, keptIn: { love: 1, good: 2, needs: 0, paid: 1 }, keptCards: 3, canUndo: true } },
    { name: 'A second look', component: SortingScreen,
      props: { position: 20, total: 20, item: { kind: 'deck', text: 'Planning a big event' }, secondLook: true, keptIn: { love: 6, good: 7, needs: 4, paid: 5 }, keptCards: 12, canUndo: true } },
  ],
  'prompt-card': [
    { name: 'A prompt card', component: SortingScreen,
      props: { position: 5, total: 20, item: { kind: 'prompt', circle: 'needs', text: 'Who do you most want to help?' }, keptIn: { love: 1, good: 2, needs: 0, paid: 1 }, keptCards: 3, canUndo: true } },
    { name: 'The longest prompt', component: SortingScreen,
      props: { position: 44, total: 45, item: { kind: 'prompt', circle: 'paid', text: 'What would someone pay you to do, if you asked them for it tomorrow morning?' }, keptIn: { love: 12, good: 10, needs: 11, paid: 10 }, keptCards: 30, canUndo: true } },
    { name: 'An own card', component: SortingScreen,
      props: { position: 5, total: 20, item: { kind: 'deck', text: 'Fixing what is broken' }, keptIn: { love: 1, good: 2, needs: 0, paid: 1 }, keptCards: 3, own: true, canUndo: true } },
    { name: 'An own card after the deck is finished', component: SortingScreen,
      props: { position: 20, total: 20, item: null, keptIn: { love: 6, good: 7, needs: 4, paid: 5 }, keptCards: 12, own: true, canUndo: true } },
  ],
  'finish-early': [
    { name: 'New game: nothing to undo', component: SortingScreen,
      props: { position: 0, total: 20, item: { kind: 'deck', text: 'Fixing what is broken' }, keptIn: none, keptCards: 0, canUndo: false } },
    { name: 'Part way: undo and finish early', component: SortingScreen,
      props: { position: 7, total: 20, item: { kind: 'deck', text: 'Making music' }, keptIn: { love: 3, good: 2, needs: 1, paid: 2 }, keptCards: 5, canUndo: true } },
    { name: 'Deck finished: undo only', component: SortingScreen,
      props: { position: 20, total: 20, item: null, keptIn: { love: 6, good: 7, needs: 4, paid: 5 }, keptCards: 12, canUndo: true } },
  ],
  'friend-handover': [
    { name: 'Hand this to a friend', component: FriendPassScreen, props: { step: 'handover', count: 5 } },
  ],
  'friend-answers': [
    { name: 'First question', component: FriendAnswerScreen, props: { question: 'What are they better at than they realise?', left: 5 } },
    { name: 'Last question', component: FriendAnswerScreen, props: { question: 'What do they talk about with the most energy?', left: 1 } },
    { name: 'Hand it back: 2 cards', component: FriendPassScreen, props: { step: 'handback', count: 2 } },
    { name: 'Hand it back: 1 card', component: FriendPassScreen, props: { step: 'handback', count: 1 } },
  ],
  'friend-review': [
    { name: 'First of two cards', component: FriendReviewScreen,
      props: { card: { text: 'Fixing my bike', prompt: 'What do you go to them for help with?', circle: 'good' }, left: 2 } },
    { name: 'Last card, the longest text', component: FriendReviewScreen,
      props: { card: { text: 'Supercalifragilisticexpialidocious and other very long words that fill the card', prompt: 'What do they talk about with the most energy?', circle: 'love' }, left: 1 } },
  ],
  'create-join': [
    { name: 'Create or join',component: CreateJoinScreen, props: { error: null } },
    { name: 'Opened from a shared link', component: CreateJoinScreen, props: { code: 'K7QXM', error: null } },
    { name: 'Error: no such room', component: CreateJoinScreen, props: { error: { errorCode: 'RoomNotFound', message: '' }, errorOn: 'join' } },
    { name: 'Error: name taken', component: CreateJoinScreen, props: { code: 'K7QXM', error: { errorCode: 'NameTaken', message: '' } } },
    { name: 'Error: room full', component: CreateJoinScreen, props: { code: 'K7QXM', error: { errorCode: 'RoomFull', message: '' } } },
  ],
  lobby: [
    { name: 'Host alone: cannot start', component: LobbyScreen, props: { room: sampleRooms.lobbyAlone(), error: null } },
    { name: 'Host with four players, one away', component: LobbyScreen, props: { room: sampleRooms.lobbyHost(), error: null } },
    { name: 'Guest: settings read-only', component: LobbyScreen, props: { room: sampleRooms.lobbyGuest(), error: null } },
    { name: 'Two players: the Duo game', component: LobbyScreen, props: { room: sampleRooms.lobbyTwo(), error: null } },
    { name: 'Full: 16 players', component: LobbyScreen, props: { room: sampleRooms.lobbyFull(), error: null } },
    { name: 'Introductions on: host', component: LobbyScreen, props: { room: sampleRooms.lobbyIntroductionsHost(), error: null } },
    { name: 'Introductions on: guest who has answered nothing', component: LobbyScreen, props: { room: sampleRooms.lobbyIntroductionsGuest(), error: null } },
    { name: 'Error: too few players', component: LobbyScreen, props: { room: sampleRooms.lobbyHost(), error: { errorCode: 'TooFewPlayers', message: '' } } },
  ],
  writing: [
    { name: 'Nothing written yet', component: WritingScreen, props: { room: sampleRooms.writingStart() } },
    { name: 'Part way', component: WritingScreen, props: { room: sampleRooms.writingPartWay() } },
    { name: 'All written and ready', component: WritingScreen, props: { room: sampleRooms.writingReady() } },
    { name: 'With introductions: two answered, one gave none', component: WritingScreen, props: { room: sampleRooms.writingIntroductions() } },
    { name: 'Duo: the other player will know', component: WritingScreen, props: { room: sampleRooms.duoWriting() } },
  ],
  building: [
    { name: 'Nothing chosen yet', component: BuildingScreen, props: { room: sampleRooms.buildingStart(), error: null } },
    { name: 'Part way', component: BuildingScreen, props: { room: sampleRooms.buildingPartWay(), error: null } },
    { name: 'Error: choice limit reached', component: BuildingScreen, props: { room: sampleRooms.buildingLimit(), error: { errorCode: 'ChoiceLimitReached', message: '' } } },
    { name: 'Board submitted', component: BuildingScreen, props: { room: sampleRooms.buildingSubmitted(), error: null } },
    { name: 'Empty hand', component: BuildingScreen, props: { room: sampleRooms.buildingEmptyHand(), error: null } },
    { name: 'Duo: authors are known', component: BuildingScreen, props: { room: sampleRooms.duoBuilding(), error: null } },
  ],
  voting: [
    { name: 'Host, nothing voted yet', component: VotingScreen, props: { room: sampleRooms.votingOpen(), error: null } },
    { name: 'Both votes given', component: VotingScreen, props: { room: sampleRooms.votingVoted(), error: null } },
    { name: 'You wrote all of these', component: VotingScreen, props: { room: sampleRooms.votingWroteAll(), error: null } },
    { name: 'Guest', component: VotingScreen, props: { room: sampleRooms.votingGuest(), error: null } },
    { name: 'Duo: stars on your own board', component: VotingScreen, props: { room: sampleRooms.duoVoting(), error: null } },
    { name: 'Large group: every board together', component: GalleryVotingScreen, props: { room: sampleRooms.galleryVoting(), error: null } },
    { name: 'Large group: no funniest votes left', component: GalleryVotingScreen, props: { room: sampleRooms.galleryVotingUsed(), error: null } },
  ],
  reveal: [
    { name: 'Host, authors shown', component: RevealScreen, props: { room: sampleRooms.revealAuthors() } },
    { name: 'Authors hidden', component: RevealScreen, props: { room: sampleRooms.revealNoAuthors() } },
    { name: 'Guest, last board', component: RevealScreen, props: { room: sampleRooms.revealGuestLastBoard() } },
    { name: 'A board with no cards', component: RevealScreen, props: { room: sampleRooms.revealNoCards() } },
    { name: 'Large group: moves on by itself', component: RevealScreen, props: { room: sampleRooms.revealLarge() } },
    { name: 'Large group: paused, as a guest sees it', component: RevealScreen, props: { room: sampleRooms.revealLargePausedGuest() } },
  ],
  scores: [
    { name: 'Host, one winner', component: ScoresScreen, props: { room: sampleRooms.scoresWinner(), saved: null } },
    { name: 'A tie for first', component: ScoresScreen, props: { room: sampleRooms.scoresTie(), saved: null } },
    { name: 'Saved to the solo game', component: ScoresScreen, props: { room: sampleRooms.scoresWinner(), saved: 6 } },
    { name: 'Guest who chose no cards', component: ScoresScreen, props: { room: sampleRooms.scoresGuestNoBoard(), saved: null } },
    { name: 'Full: 8 players', component: ScoresScreen, props: { room: sampleRooms.scoresFull(), saved: null } },
    { name: 'With points for each card', component: ScoresScreen, props: { room: sampleRooms.scoresPerCard(), saved: null } },
  ],
  results: [
    { name: 'Voyage: the arrival and the logbook', component: ArrivalScreen, props: { arrival: voyages.arrival } },
    { name: 'Nothing kept', component: ResultsScreen, props: { results: sampleResults([]) } },
    { name: 'Typical, one ikigai card', component: ResultsScreen, props: { results: typical } },
    { name: 'No ikigai card yet', component: ResultsScreen,
      props: { results: sampleResults([{ text: 'Cooking for other people', circles: ['love', 'good'] }, { text: 'Solving a tricky puzzle', circles: ['love', 'good'] }, { text: 'Fixing what is broken', circles: ['good', 'paid'] }, { text: 'Long walks', circles: ['love'] }]) } },
    { name: 'One circle each', component: ResultsScreen,
      props: { results: sampleResults([{ text: 'Long walks', circles: ['love'] }, { text: 'Spreadsheets', circles: ['paid'] }]) } },
    { name: 'Full: every region, long texts', component: ResultsScreen,
      props: { results: sampleResults(everyRegion.flatMap((circles) => [1, 2, 3].map((n) => ({ text: `Supercalifragilisticexpialidocious and other very long words, card ${n} of ${circles.length}`, circles })))) } },
    { name: 'The final cut, four cards: one must go', component: FinalCutScreen,
      props: { cut: sampleFinalCut(['Teaching someone a skill', 'Cooking for other people', 'Fixing what is broken', 'Playing music']) } },
    { name: 'The final cut, seven cards, one the longest', component: FinalCutScreen,
      props: { cut: sampleFinalCut(['Teaching someone a skill', 'Cooking for other people', 'Fixing what is broken', 'Playing music', 'Looking after the allotment',
        'Supercalifragilisticexpialidocious and other very long words that fill the card', 'Long walks']) } },
  ],
};
