// Rooms made from sample data, one for each state the gallery shows a multiplayer screen in (IKI-51-R10,
// IKI-51-R11). Nothing here is played: each is a snapshot as the server might send it.
import { defaultSettings, type CardDto, type IntroductionDto, type PlayerSummary, type RevealedCardDto, type RoomSnapshot, type VotingBoardDto } from '@/domain/match/contract';
import { RoomView } from '@/domain/match/roomView';
import type { RuleValues } from '@/domain/match/ruleValues';
import type { Circle } from '@/domain/shared/circle';

const names = ['Ana', 'Ben', 'Cy', 'Di', 'Eve', 'Flo', 'Gus', 'Hal', 'Ida', 'Jo', 'Kit', 'Lu', 'Mo', 'Nia', 'Oz', 'Pip'];
const order: Circle[] = ['love', 'good', 'needs', 'paid'];
const long = 'Supercalifragilisticexpialidocious and other very long words that fill the card';
const deadline = () => new Date(Date.now() + 4 * 60_000 + 32_000).toISOString();

/** Sample rule values in which every number differs from the standard rule set's. */
const houseRules: RuleValues = {
  id: 'house', version: 3, name: 'House rules',
  variants: [
    { from: 3, to: 3, variant: 'Standard', slotsPerSubject: 4, authorsPerSubject: 2, votesPerCategory: 1 },
    { from: 4, to: 4, variant: 'Standard', slotsPerSubject: 3, authorsPerSubject: 3, votesPerCategory: 1 },
    { from: 5, to: 10, variant: 'LargeGroup', slotsPerSubject: 2, authorsPerSubject: 3, votesPerCategory: 2 },
  ],
  points: { perCircle: 2, perVote: 3 },
  timers: {
    writingSeconds: { default: 300, min: 120, max: 480 }, buildingSeconds: { default: 150, min: 90, max: 250 },
    votingSeconds: { default: 30, min: 10, max: 60 }, gallerySecondsPerBoard: 10, gallerySecondsCap: 60, revealSecondsPerBoard: 8,
  },
  choice: { percent: { default: 75, min: 50, max: 100 }, wholeHandBelow: 3 },
  showAuthors: false,
};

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

const snapshotOfWriting = (): RoomSnapshot => ({
  roomCode: 'K7QXM', version: 1, phase: 'Writing', deadline: deadline(), hostId: 'p0', viewerId: 'p0', settings: { ...defaultSettings }, players: players(4),
  progress: [{ playerId: 'p0', done: 0, total: 12, ready: false }, { playerId: 'p1', done: 3, total: 12, ready: false }, { playerId: 'p2', done: 0, total: 12, ready: false }, { playerId: 'p3', done: 1, total: 12, ready: false }],
  mySlots: slots(0), myHand: [], choiceLimit: 0, boards: [], voting: null, reveal: null, scores: null,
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

// The Duo and Large group variants (IKI-40).
const duoCards = boardCards.map((c) => ({ ...c, authorId: 'p1' }));
const galleryBoards = (mine: Partial<VotingBoardDto>[] = []): VotingBoardDto[] => [
  ['p1', [card(11, 'Fixing everyone’s wifi', 'good', ['good', 'paid']), card(12, 'Napping professionally', 'love', ['love'])], ['c12']],
  ['p2', [card(21, 'Old maps', 'love', ['love']), card(22, 'Running the meeting', 'paid', ['good', 'paid'])], []],
  ['p3', [card(31, 'Kindness to strangers', 'needs', ['needs']), card(32, long, 'good', ['love', 'good', 'needs', 'paid'])], []],
].map(([subjectId, cards, myCardIds], index) => ({
  subjectId: subjectId as string, cards: cards as CardDto[], boardNumber: index + 1, boardCount: 3, votersDone: 2, votersExpected: 9,
  myVotes: { funniest: null, accurate: null }, myCardIds: myCardIds as string[], ...mine[index],
}));
const largeReveal = (more: Partial<RoomSnapshot> = {}) => reveal(true, {
  variant: 'LargeGroup', players: players(9), deadline: new Date(Date.now() + 12_000).toISOString(),
  reveal: { subjectId: 'p1', cards: revealed(true), boardNumber: 2, boardCount: 9 }, ...more,
});

// Introductions (IKI-57): six questions, some answered.
const introduction = (more: Partial<IntroductionDto> = {}): IntroductionDto => ({
  questions: [
    { questionId: 'bio-1', kind: 'biographical', text: 'What do you do for work, or what did you study?' },
    { questionId: 'bio-2', kind: 'biographical', text: 'What did you love doing when you were ten?' },
    { questionId: 'bio-5', kind: 'biographical', text: 'What is a skill you taught yourself?' },
    { questionId: 'people-1', kind: 'interpersonal', text: 'What do friends come to you for?' },
    { questionId: 'people-3', kind: 'interpersonal', text: 'In a group, do you lead, plan, listen or make people laugh?' },
    { questionId: 'people-8', kind: 'interpersonal', text: 'Who do you most like to spend time with: children, older people, animals, a team, or nobody for a while?' },
  ],
  answered: [{ playerId: 'p0', answered: 2 }, { playerId: 'p1', answered: 6 }, { playerId: 'p2', answered: 0 }, { playerId: 'p3', answered: 3 }],
  myAnswers: [{ playerId: 'p0', questionId: 'bio-1', text: 'I teach maths to teenagers' }, { playerId: 'p0', questionId: 'people-1', text: 'A lift to the airport' }],
  subjectAnswers: [],
  ...more,
});
const introductionsOn = { ...defaultSettings, introductions: true };
const answersAboutOthers = [
  { playerId: 'p1', questionId: 'bio-1', text: 'Nursing, mostly night shifts' },
  { playerId: 'p1', questionId: 'bio-5', text: 'Bread, after many bricks' },
  { playerId: 'p1', questionId: 'people-3', text: 'I plan, and bring the snacks' },
  { playerId: 'p3', questionId: 'bio-2', text: 'Drawing maps of made-up islands' },
  { playerId: 'p3', questionId: 'people-8', text: long },
];

/** Every sample room, by the name of the state it shows. */
export const sampleRooms = {
  lobbyTwo: () => room({ players: players(2) }),
  duoWriting: () => room({ phase: 'Writing', variant: 'Duo', players: players(2), deadline: deadline(), mySlots: slots(3).filter((s) => s.subjectId === 'p1'),
    progress: [{ playerId: 'p0', done: 3, total: 8, ready: false }, { playerId: 'p1', done: 8, total: 8, ready: true }] }),
  duoBuilding: () => building(2, false, { variant: 'Duo', players: players(2), myHand: hand(2).slice(0, 8).map((c) => ({ ...c, authorId: 'p1' })), choiceLimit: 4,
    progress: [{ playerId: 'p0', done: 2, total: 4, ready: false }, { playerId: 'p1', done: 4, total: 4, ready: true }] }),
  duoVoting: () => voting({ subjectId: 'p0', cards: duoCards, boardNumber: 1, boardCount: 1, votersDone: 1, votersExpected: 2, myVotes: { funniest: null, accurate: null }, myCardIds: [] },
    { variant: 'Duo', players: players(2) }),
  galleryVoting: () => room({ phase: 'Voting', variant: 'LargeGroup', players: players(9), deadline: deadline(), gallery: galleryBoards(), votesLeft: { funniest: 3, accurate: 3 } }),
  galleryVotingUsed: () => room({ phase: 'Voting', variant: 'LargeGroup', players: players(9), viewerId: 'p4', deadline: deadline(),
    gallery: galleryBoards([{ myVotes: { funniest: 'c11', accurate: null }, myCardIds: [] }, { myVotes: { funniest: 'c22', accurate: 'c21' } }, { myVotes: { funniest: 'c31', accurate: null } }]),
    votesLeft: { funniest: 0, accurate: 2 } }),
  revealLarge: () => largeReveal(),
  revealLargePaused: () => largeReveal({ revealPaused: true, deadline: null }),
  revealLargePausedGuest: () => largeReveal({ revealPaused: true, deadline: null, viewerId: 'p2' }),
  scoresPerCard: () => {
    const plain = scores([18, 27, 21, 9]);
    const written: Record<string, number> = { p0: 12, p1: 12, p2: 7, p3: 0 };
    return scores([18, 27, 21, 9], { scores: { ...plain.scores!, leaderboard: plain.scores!.leaderboard.map((row) => ({
      ...row, cardsWritten: written[row.playerId]!, pointsPerCard: written[row.playerId] ? Math.round((row.total / written[row.playerId]!) * 10) / 10 : 0 })) } });
  },
  lobbyAlone: () => room({ players: players(1) }),
  // Introductions turned on: the host's view, and a guest who has answered nothing yet (IKI-57).
  lobbyIntroductionsHost: () => room({ settings: introductionsOn, introduction: introduction() }),
  lobbyIntroductionsGuest: () => room({ viewerId: 'p2', settings: introductionsOn, introduction: introduction({ myAnswers: [] }) }),
  // Writing with introductions: Ben and Di answered, Cy gave none (IKI-57-R12).
  writingIntroductions: () => RoomView.fromSnapshot({
    ...snapshotOfWriting(), settings: introductionsOn, introduction: introduction({ subjectAnswers: answersAboutOthers }),
  }),
  lobbyHost: () => room({ players: [seat(0), seat(1), seat(2, { connected: false }), seat(3)] }),
  lobbyGuest: () => room({ viewerId: 'p2', players: players(5) }),
  lobbyFull: () => room({ players: players(16) }),
  // A room whose server plays another rule set than the standard one: the lobby shows its limits and counts (IKI-50-R8).
  lobbyHouseRules: () => room({ settings: { writingMinutes: 5, buildingMinutes: 2, votingSeconds: 30, choicePercent: 75, showAuthors: false }, rules: houseRules }),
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
