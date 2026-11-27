// Requirements: IKI-16-R6, IKI-16-R7, IKI-16-R9, IKI-16-R10, IKI-26-R5, IKI-34-R17, IKI-34-R18, IKI-18-R1, IKI-18-R4, IKI-18-R8, IKI-19-R3, IKI-19-R6,
// IKI-20-R4, IKI-20-R5, IKI-20-R6, IKI-20-R10, IKI-21-R5, IKI-21-R6, IKI-21-R9, IKI-23-R7, IKI-17-R4, IKI-17-R8, IKI-40-R2
import { describe, expect, it } from 'vitest';
import type { RoomEvent, RoomSnapshot, VotingBoardDto } from './contract';
import { checkDisplayName, normaliseRoomCode } from './joining';
import { RoomView } from './roomView';
import { card, player, slot, snapshot } from './testSupport';
import { allocationFor } from './variant';

const view = (more: Partial<RoomSnapshot> = {}) => RoomView.fromSnapshot(snapshot(more));
const applied = (room: RoomView, event: RoomEvent) => {
  const next = room.apply(event);
  if (!next) throw new Error('gap');
  return next;
};

const hand = [
  card('c1', 'Fixing wifi', 'good'), card('c2', 'Napping', 'love'), card('c3', 'Alphabetising spices', 'paid'),
  card('c4', 'Listening', 'needs'), card('c5', 'Baking', 'love'),
];
const building = (more: Partial<RoomSnapshot> = {}) => view({ phase: 'Building', myHand: hand, choiceLimit: 3, ...more });
const votingBoard: VotingBoardDto = {
  subjectId: 'p1', boardNumber: 1, boardCount: 4, votersDone: 0, votersExpected: 4,
  cards: [card('c1', 'Fixing wifi', 'good', ['good']), card('c2', 'Napping', 'love', ['love'])],
  myVotes: { funniest: null, accurate: null }, myCardIds: ['c2'],
};

describe('a room view', () => {
  it('is built from a snapshot and shows who is who (IKI-18-R1)', () => {
    const room = view();
    expect(room.code).toBe('K7QXM');
    expect(room.players.map((p) => p.displayName)).toEqual(['Ana', 'Ben', 'Cy', 'Di']);
    expect(room.me!.displayName).toBe('Ana');
    expect(room.host!.displayName).toBe('Ana');
    expect(room.isHost).toBe(true);
    expect(view({ viewerId: 'p2' }).isHost).toBe(false);
    expect(room.nameOf('p3')).toBe('Di');
    expect(room.nameOf('nobody')).toBe('');
  });

  it('lists players in seat order whatever order they arrive in', () => {
    expect(view({ players: [player(2, 'Cy'), player(0, 'Ana'), player(1, 'Ben')] }).players.map((p) => p.seat)).toEqual([0, 1, 2]);
  });

  it('cannot be changed from outside (IKI-34-R17)', () => {
    const given = snapshot();
    const room = RoomView.fromSnapshot(given);
    given.players[0]!.displayName = 'Changed';
    given.players.pop();
    expect(room.players.map((p) => p.displayName)).toEqual(['Ana', 'Ben', 'Cy', 'Di']);
    expect(Object.isFrozen(room)).toBe(true);
  });
});

describe('applying events', () => {
  it('applies an event one version on, and gives a new view (IKI-16-R6, IKI-26-R5)', () => {
    const room = view();
    const next = applied(room, { type: 'PlayerJoined', version: 2, player: player(4, 'Eve') });
    expect(next.version).toBe(2);
    expect(next.players).toHaveLength(5);
    expect(room.players).toHaveLength(4);
  });

  it('applies a second event of the same version, since one command can send several (IKI-16-R9)', () => {
    let room = applied(view(), { type: 'PhaseChanged', version: 2, phase: 'Writing', deadline: '2026-11-27T10:06:00Z' });
    room = applied(room, { type: 'SlotsAssigned', version: 2, slots: [slot('s1', 'p1', 'love')] });
    expect(room.phase).toBe('Writing');
    expect(room.deadline).toBe('2026-11-27T10:06:00Z');
    expect(room.version).toBe(2);
  });

  it('asks for a snapshot when a version was missed (IKI-16-R7)', () => {
    expect(view().apply({ type: 'PlayerLeft', version: 3, playerId: 'p3' })).toBeNull();
  });

  it('ignores an event older than what it has (IKI-16-R10)', () => {
    const room = view({ version: 5 });
    expect(room.apply({ type: 'PlayerLeft', version: 4, playerId: 'p3' })).toBe(room);
  });

  it('takes a snapshot whatever its version', () => {
    const room = applied(view({ version: 9 }), { type: 'RoomSnapshot', version: 3, snapshot: snapshot({ version: 3, phase: 'Scores' }) });
    expect([room.version, room.phase]).toEqual([3, 'Scores']);
  });

  it('follows players joining, leaving, dropping and the host changing (IKI-18-R1)', () => {
    let room = applied(view(), { type: 'PlayerLeft', version: 2, playerId: 'p3' });
    room = applied(room, { type: 'PlayerConnectionChanged', version: 3, player: player(1, 'Ben', { connected: false }) });
    room = applied(room, { type: 'HostChanged', version: 4, playerId: 'p2' });
    expect(room.players.map((p) => [p.displayName, p.connected])).toEqual([['Ana', true], ['Ben', false], ['Cy', true]]);
    expect(room.host!.displayName).toBe('Cy');
    expect(room.isHost).toBe(false);
  });

  it('knows the viewer was removed when they leave the list', () => {
    const room = applied(view({ viewerId: 'p3' }), { type: 'PlayerLeft', version: 2, playerId: 'p3' });
    expect(room.me).toBeNull();
  });

  it('follows settings, and a room that closes', () => {
    let room = applied(view(), { type: 'SettingsChanged', version: 2, settings: { ...view().settings, writingMinutes: 9 } });
    expect(room.settings.writingMinutes).toBe(9);
    expect(room.closed).toBeNull();
    room = applied(room, { type: 'RoomClosed', version: 3, reason: 'The room was closed.' });
    expect(room.closed).toBe('The room was closed.');
  });

  it('clears the last match when the room returns to the lobby', () => {
    const scored = view({
      phase: 'Scores', myHand: hand, mySlots: [slot('s1', 'p1', 'love', 'x')], players: [player(0, 'Ana', { score: 9, ready: true }), player(1, 'Ben', { score: 4 })],
      scores: { leaderboard: [], awards: { funniest: [], accurate: [] } },
    });
    const room = applied(scored, { type: 'PhaseChanged', version: 2, phase: 'Lobby', deadline: null });
    expect([room.hand, room.slotsBySubject, room.scores, room.progress]).toEqual([[], [], null, []]);
    expect(room.players.map((p) => [p.score, p.ready])).toEqual([[0, false], [0, false]]);
  });
});

describe('the lobby', () => {
  it('can start with two connected players, and not with one (IKI-18-R4)', () => {
    expect(view({ players: [player(0, 'Ana')] }).canStart).toBe(false);
    expect(view({ players: [player(0, 'Ana'), player(1, 'Ben')] }).canStart).toBe(true);
    expect(view({ players: [player(0, 'Ana'), player(1, 'Ben', { connected: false })] }).canStart).toBe(false);
  });

  it('says how many cards everyone writes and receives, and which variant it is (IKI-18-R8, IKI-40-R2)', () => {
    expect(view().allocation).toEqual({ variant: 'Standard', perSubject: 4, cardsEach: 12 });
    expect(view({ players: [player(0, 'Ana')] }).allocation).toBeNull();
    expect([2, 3, 4, 5, 6, 7, 8, 9, 16].map((n) => [allocationFor(n)!.variant, allocationFor(n)!.cardsEach])).toEqual([
      ['Duo', 8], ['Standard', 12], ['Standard', 12], ['Standard', 12], ['Standard', 15], ['Standard', 12], ['Standard', 14], ['LargeGroup', 12], ['LargeGroup', 12]]);
    expect([allocationFor(1), allocationFor(17)]).toEqual([null, null]);
  });
});

describe('writing', () => {
  const slots = [slot('s1', 'p2', 'love'), slot('s2', 'p1', 'good', 'Fixing wifi'), slot('s3', 'p1', 'needs'), slot('s4', 'p2', 'paid')];
  const writing = () => view({ phase: 'Writing', mySlots: slots, progress: [{ playerId: 'p0', done: 1, total: 4, ready: false }, { playerId: 'p1', done: 4, total: 4, ready: true }] });

  it('groups the viewer’s slots by subject, in seat order (IKI-19-R3)', () => {
    expect(writing().slotsBySubject.map((g) => [g.subject.displayName, g.slots.map((s) => s.slotId)])).toEqual([['Ben', ['s2', 's3']], ['Cy', ['s1', 's4']]]);
  });

  it('shows each player’s progress and never their text (IKI-19-R6)', () => {
    const room = applied(writing(), { type: 'ProgressChanged', version: 2, progress: [{ playerId: 'p2', done: 2, total: 4, ready: false }] });
    expect(room.progressOf('p1')).toEqual({ playerId: 'p1', done: 4, total: 4, ready: true });
    expect(room.progressOf('p2')!.done).toBe(2);
    expect(room.progressOf('p3')).toBeNull();
    expect(room.amReady).toBe(false);
    expect(applied(room, { type: 'ProgressChanged', version: 3, progress: [{ playerId: 'p0', done: 4, total: 4, ready: true }] }).amReady).toBe(true);
  });

  it('keeps the text of a slot once the server has accepted it', () => {
    const room = writing().withSlotText('s1', 'Dancing');
    expect(room.slotsBySubject[1]!.slots[0]!.text).toBe('Dancing');
    expect(writing().slotsBySubject[1]!.slots[0]!.text).toBe('');
  });
});

describe('building', () => {
  it('counts the choices used and left (IKI-20-R4, IKI-20-R6)', () => {
    let room = building();
    expect([room.choiceLimit, room.choicesUsed, room.choicesLeft]).toEqual([3, 0, 3]);
    room = room.withPlacement('c1', ['paid', 'good']).withPlacement('c2', ['love']);
    expect([room.choicesUsed, room.choicesLeft]).toEqual([2, 1]);
    expect(room.chosenCards.map((c) => [c.cardId, c.circles])).toEqual([['c1', ['good', 'paid']], ['c2', ['love']]]);
    expect(room.withPlacement('c1', []).choicesUsed).toBe(1);
  });

  it('gets the hand and the limit when the hand is dealt', () => {
    const room = applied(view({ phase: 'Building' }), { type: 'HandDealt', version: 2, cards: hand, choiceLimit: 3 });
    expect([room.hand.length, room.choiceLimit]).toEqual([5, 3]);
  });

  it('sees a choice beyond the limit before it is sent (IKI-20-R5, IKI-34-R18)', () => {
    const full = building().withPlacement('c1', ['good']).withPlacement('c2', ['love']).withPlacement('c3', ['paid']);
    expect(full.checkPlace('c4', ['needs'])).toBe('ChoiceLimitReached');
    expect(full.checkPlace('c1', ['good', 'love'])).toBeNull();
    expect(full.checkPlace('c1', [])).toBeNull();
    expect(building().checkPlace('c4', ['needs'])).toBeNull();
  });

  it('sees a card that is not in the hand, a circle that is not one, and the wrong moment', () => {
    expect(building().checkPlace('zz', ['love'])).toBe('NotYourCard');
    expect(building().checkPlace('c1', ['bogus' as 'love'])).toBe('CircleInvalid');
    expect(view({ phase: 'Voting', myHand: hand, choiceLimit: 3 }).checkPlace('c1', ['love'])).toBe('WrongPhase');
    const submitted = building({ progress: [{ playerId: 'p0', done: 0, total: 5, ready: true }] });
    expect(submitted.boardSubmitted).toBe(true);
    expect(submitted.checkPlace('c1', ['love'])).toBe('WrongPhase');
  });

  it('knows an empty hand (IKI-20-R10)', () => {
    expect(view({ phase: 'Building' }).hand).toEqual([]);
  });
});

describe('voting', () => {
  const voting = () => view({ phase: 'Voting', voting: votingBoard });

  it('sees a vote for the viewer’s own card, or for a card not on the board, before it is sent (IKI-21-R5, IKI-21-R9)', () => {
    expect(voting().checkVote('c2')).toBe('OwnCardVote');
    expect(voting().checkVote('zz')).toBe('CardNotOnBoard');
    expect(voting().checkVote('c1')).toBeNull();
    expect(view().checkVote('c1')).toBe('WrongPhase');
  });

  it('remembers the viewer’s votes, the latest in each category', () => {
    const room = voting().withVote('funniest', 'c1').withVote('accurate', 'c1');
    expect(room.voting!.myVotes).toEqual({ funniest: 'c1', accurate: 'c1' });
  });

  it('knows when the viewer wrote every card on the board (IKI-21-R6)', () => {
    expect(voting().wroteAllOnBoard).toBe(false);
    expect(view({ phase: 'Voting', voting: { ...votingBoard, myCardIds: ['c1', 'c2'] } }).wroteAllOnBoard).toBe(true);
  });

  it('follows the next board and how many have voted', () => {
    let room = applied(voting(), { type: 'VoteProgressChanged', version: 2, votersDone: 3 });
    expect(room.voting!.votersDone).toBe(3);
    room = applied(room, { type: 'VotingBoardShown', version: 3, board: { ...votingBoard, subjectId: 'p2', boardNumber: 2 }, deadline: '2026-11-27T10:20:00Z' });
    expect([room.voting!.subjectId, room.voting!.votersDone, room.deadline]).toEqual(['p2', 0, '2026-11-27T10:20:00Z']);
  });
});

describe('reveal and scores', () => {
  const revealed = { subjectId: 'p0', boardNumber: 1, boardCount: 2, cards: [
    { ...card('c1', 'Fixing wifi', 'good', ['good', 'needs'], 'p1'), funniestVotes: 0, accurateVotes: 2 },
    { ...card('c2', 'Napping', 'love', ['love'], 'p2'), funniestVotes: 3, accurateVotes: 0 }] };

  it('shows the revealed board and keeps it as that subject’s board', () => {
    const room = applied(view({ phase: 'Reveal' }), { type: 'BoardRevealed', version: 2, board: revealed });
    expect(room.reveal!.cards.map((c) => c.authorId)).toEqual(['p1', 'p2']);
    expect(room.myBoard.map((c) => c.text)).toEqual(['Fixing wifi', 'Napping']);
  });

  it('takes a removed card off everything it was on (IKI-23-R7)', () => {
    let room = applied(view({ phase: 'Reveal' }), { type: 'BoardRevealed', version: 2, board: revealed });
    room = applied(room, { type: 'CardRemoved', version: 3, cardId: 'c2' });
    expect(room.reveal!.cards.map((c) => c.cardId)).toEqual(['c1']);
    expect(room.myBoard.map((c) => c.cardId)).toEqual(['c1']);
    const voting = applied(view({ phase: 'Voting', voting: votingBoard }), { type: 'CardRemoved', version: 2, cardId: 'c1' });
    expect(voting.voting!.cards.map((c) => c.cardId)).toEqual(['c2']);
  });

  it('shows the scores it is sent, with the winners, and decides none itself (IKI-34-R17)', () => {
    const scores = {
      leaderboard: [
        { playerId: 'p1', rank: 1, winner: true, total: 21, fromChoices: 9, fromFunniest: 8, fromAccurate: 4 },
        { playerId: 'p2', rank: 1, winner: true, total: 21, fromChoices: 11, fromFunniest: 4, fromAccurate: 6 },
        { playerId: 'p0', rank: 3, winner: false, total: 18, fromChoices: 10, fromFunniest: 4, fromAccurate: 4 }],
      awards: { funniest: [], accurate: [] },
    };
    let room = applied(view({ phase: 'Reveal' }), { type: 'PhaseChanged', version: 2, phase: 'Scores', deadline: null });
    room = applied(room, { type: 'ScoresPublished', version: 2, scores });
    expect(room.winners.map((p) => p.displayName)).toEqual(['Ben', 'Cy']);
    expect(room.players.map((p) => p.score)).toEqual([18, 21, 21, 0]);
    expect(room.scores!.leaderboard[2]!.rank).toBe(3);
  });
});

describe('joining', () => {
  it('reads a room code typed in lower case with spaces round it (IKI-17-R8)', () => {
    expect(normaliseRoomCode(' k7qxm ')).toBe('K7QXM');
    expect(normaliseRoomCode('k7 qxm')).toBe('K7QXM');
  });

  it('gives nothing for a code that cannot be one (IKI-17-R1)', () => {
    expect(normaliseRoomCode('K7QX')).toBeNull();
    expect(normaliseRoomCode('K7QXMM')).toBeNull();
    expect(normaliseRoomCode('K7QX0')).toBeNull();
    expect(normaliseRoomCode('K7QXI')).toBeNull();
  });

  it('accepts a display name of 1 to 20 characters after trimming (IKI-17-R4)', () => {
    expect(checkDisplayName('  Sam ')).toBeNull();
    expect(checkDisplayName('x'.repeat(20))).toBeNull();
    expect(checkDisplayName('   ')).toBe('NameInvalid');
    expect(checkDisplayName('x'.repeat(21))).toBe('NameInvalid');
  });
});
