// Rooms made from sample data, one for each state the gallery shows a multiplayer screen in (IKI-51-R10,
// IKI-51-R11). Nothing here is played: each is a snapshot as the server might send it.
import { defaultSettings, type CardDto, type PlayerSummary, type RevealedCardDto, type RoomSnapshot, type VotingBoardDto } from '@/domain/match/contract';
import { RoomView } from '@/domain/match/roomView';
import type { Circle } from '@/domain/shared/circle';

const names = ['Ana', 'Ben', 'Cy', 'Di', 'Eve', 'Flo', 'Gus', 'Hal', 'Ida', 'Jo', 'Kit', 'Lu', 'Mo', 'Nia', 'Oz', 'Pip'];
const order: Circle[] = ['love', 'good', 'needs', 'paid'];
const long = 'Supercalifragilisticexpialidocious and other very long words that fill the card';
const deadline = () => new Date(Date.now() + 4 * 60_000 + 32_000).toISOString();

const seat = (index: number, more: Partial<PlayerSummary> = {}): PlayerSummary =>
  ({ playerId: `p${index}`, displayName: names[index]!, seat: index, connected: true, ready: false, spectator: false, score: 0, ...more });
const players = (count: number) => Array.from({ length: count }, (_, index) => seat(index));
const card = (id: number, text: string, suggested: Circle, circles: Circle[] = [], authorId = ''): CardDto =>
  ({ cardId: `c${id}`, text, suggestedCircle: suggested, circles, authorId });

function room(more: Partial<RoomSnapshot>): RoomView {
  return RoomView.fromSnapshot({
    roomCode: 'K7QXM', version: 1, phase: 'Lobby', deadline: null, hostId: 'p0', viewerId: 'p0', settings: { ...defaultSettings }, players: players(4),
    progress: [], mySlots: [], myHand: [], choiceLimit: 0, boards: [], voting: null, reveal: null, scores: null, ...more,
  });
}

const slots = (filled: number) => [1, 2, 3].flatMap((subject) => order.map((circle, index) => {
  const number = (subject - 1) * 4 + index;
  return { slotId: `s${number}`, subjectId: `p${subject}`, circle, text: number < filled ? ['Fixing everyone’s wifi', 'Long walks with no plan', long][number % 3]! : '' };
}));
const writing = (filled: number, ready: boolean, others: [number, boolean][]) => room({
  phase: 'Writing', deadline: deadline(), mySlots: slots(filled),
  progress: [{ playerId: 'p0', done: filled, total: 12, ready }, ...others.map(([done, isReady], index) => ({ playerId: `p${index + 1}`, done, total: 12, ready: isReady }))],
});

const handTexts = ['Fixing everyone’s wifi', 'Napping professionally', 'Alphabetising spices', 'Someone who listens properly', 'Cooking for a full table', 'Explaining hard things simply',
  'Planning other people’s holidays', 'Kindness to strangers', 'Old maps', 'Parking in tight spots', 'Running the meeting', long];
const placements: Circle[][] = [['love', 'good', 'needs', 'paid'], ['love', 'good'], ['good', 'paid'], ['needs'], ['love', 'needs', 'paid'], ['love', 'paid']];
const hand = (chosen: number) => handTexts.map((text, index) => card(index + 1, text, order[index % 4]!, index < chosen ? placements[index]! : []));
const building = (chosen: number, submitted: boolean, more: Partial<RoomSnapshot> = {}) => room({
  phase: 'Building', deadline: deadline(), myHand: hand(chosen), choiceLimit: 6,
  progress: [{ playerId: 'p0', done: chosen, total: 6, ready: submitted }, { playerId: 'p1', done: 6, total: 6, ready: true }, { playerId: 'p2', done: 2, total: 6, ready: false }, { playerId: 'p3', done: 0, total: 6, ready: false }],
  ...more,
});

const boardCards = hand(6).filter((c) => c.circles.length > 0);
const votingBoard = (more: Partial<VotingBoardDto> = {}): VotingBoardDto => ({
  subjectId: 'p1', cards: boardCards, boardNumber: 2, boardCount: 4, votersDone: 1, votersExpected: 4, myVotes: { funniest: null, accurate: null }, myCardIds: ['c2', 'c5'], ...more,
});
const voting = (board: VotingBoardDto, more: Partial<RoomSnapshot> = {}) => room({ phase: 'Voting', deadline: deadline(), voting: board, ...more });

const revealed = (authors: boolean): RevealedCardDto[] => boardCards.map((c, index) => ({
  ...c, authorId: authors ? `p${(index % 3) + 1}` : '', funniestVotes: [0, 3, 1, 0, 0, 0][index]!, accurateVotes: [2, 0, 0, 1, 1, 0][index]!,
}));
const reveal = (authors: boolean, more: Partial<RoomSnapshot> = {}) => room({
  phase: 'Reveal', settings: { ...defaultSettings, showAuthors: authors }, reveal: { subjectId: 'p0', cards: revealed(authors), boardNumber: 1, boardCount: 4 }, ...more,
});

const scores = (totals: number[], more: Partial<RoomSnapshot> = {}) => {
  const sorted = totals.map((total, index) => ({ playerId: `p${index}`, total })).sort((a, b) => b.total - a.total);
  return room({
    phase: 'Scores', players: players(totals.length).map((p, index) => ({ ...p, score: totals[index]! })),
    boards: [{ subjectId: 'p0', cards: revealed(true), submitted: true }],
    scores: {
      leaderboard: sorted.map((row) => {
        const rank = sorted.findIndex((other) => other.total === row.total) + 1;
        const fromFunniest = Math.floor(row.total / 4) * 2;
        const fromAccurate = Math.floor(row.total / 6) * 2;
        return { ...row, rank, winner: rank === 1, fromChoices: row.total - fromFunniest - fromAccurate, fromFunniest, fromAccurate };
      }),
      awards: {
        funniest: [{ cardId: 'c2', text: 'Napping professionally', authorId: 'p2', subjectId: 'p0', votes: 3 }],
        accurate: [{ cardId: 'c1', text: 'Fixing everyone’s wifi', authorId: 'p1', subjectId: 'p0', votes: 2 }, { cardId: 'c9', text: 'Old maps', authorId: 'p3', subjectId: 'p1', votes: 2 }],
      },
    },
    ...more,
  });
};

/** Every sample room, by the name of the state it shows. */
export const sampleRooms = {
  lobbyAlone: () => room({ players: players(1) }),
  lobbyHost: () => room({ players: [seat(0), seat(1), seat(2, { connected: false }), seat(3)] }),
  lobbyGuest: () => room({ viewerId: 'p2', players: players(5) }),
  lobbyFull: () => room({ players: players(16) }),
  writingStart: () => writing(0, false, [[0, false], [0, false], [0, false]]),
  writingPartWay: () => writing(7, false, [[12, true], [5, false], [9, false]]),
  writingReady: () => writing(12, true, [[12, true], [12, true], [11, false]]),
  buildingStart: () => building(0, false),
  buildingPartWay: () => building(3, false),
  buildingLimit: () => building(6, false),
  buildingSubmitted: () => building(6, true),
  buildingEmptyHand: () => building(0, true, { myHand: [], choiceLimit: 0, progress: [{ playerId: 'p0', done: 0, total: 0, ready: true }] }),
  votingOpen: () => voting(votingBoard()),
  votingVoted: () => voting(votingBoard({ myVotes: { funniest: 'c1', accurate: 'c3' }, votersDone: 3 })),
  votingWroteAll: () => voting(votingBoard({ cards: boardCards.slice(0, 2), myCardIds: ['c1', 'c2'], votersExpected: 3 })),
  votingGuest: () => voting(votingBoard({ myCardIds: [] }), { viewerId: 'p3' }),
  revealAuthors: () => reveal(true),
  revealNoAuthors: () => reveal(false),
  revealGuestLastBoard: () => reveal(true, { viewerId: 'p2', reveal: { subjectId: 'p3', cards: revealed(true).slice(0, 2), boardNumber: 4, boardCount: 4 } }),
  revealNoCards: () => reveal(true, { reveal: { subjectId: 'p1', cards: [], boardNumber: 2, boardCount: 4 } }),
  scoresWinner: () => scores([18, 27, 21, 9]),
  scoresTie: () => scores([18, 21, 21, 18]),
  scoresGuestNoBoard: () => scores([18, 27, 21, 9], { viewerId: 'p3' }),
  scoresFull: () => scores([18, 27, 21, 9, 30, 12, 15, 24]),
};
export type SampleRoomName = keyof typeof sampleRooms;
