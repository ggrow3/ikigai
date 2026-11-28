// Requirements: IKI-40-R1, IKI-40-R7, IKI-40-R8, IKI-40-R13, IKI-40-R14, IKI-40-R16, IKI-40-R23, IKI-16-R5, IKI-34-R17
import { describe, expect, it } from 'vitest';
import type { RoomEvent, VotingBoardDto } from './contract';
import { roomEventTypes } from './contract';
import { RoomView } from './roomView';
import { card, snapshot } from './testSupport';

const board = (subjectId: string, cardIds: string[], more: Partial<VotingBoardDto> = {}): VotingBoardDto => ({
  subjectId, cards: cardIds.map((id) => card(id, `Card ${id}`, 'love', ['love'])), boardNumber: 1, boardCount: 1, votersDone: 0, votersExpected: 2,
  myVotes: { funniest: null, accurate: null }, myCardIds: [], ...more,
});
const applied = (room: RoomView, event: RoomEvent) => room.apply(event)!;

describe('the variant of a match', () => {
  it('is none in the lobby, and is the one the server names when the match starts (IKI-40-R1)', () => {
    const lobby = RoomView.fromSnapshot(snapshot());
    expect(lobby.variant).toBeNull();

    const started = applied(lobby, { type: 'PhaseChanged', version: 2, phase: 'Writing', deadline: null, variant: 'Duo' });
    expect(started.variant).toBe('Duo');
    // Later phases do not name it again, and it does not change.
    expect(applied(started, { type: 'PhaseChanged', version: 3, phase: 'Building', deadline: null }).variant).toBe('Duo');
    expect(applied(started, { type: 'PhaseChanged', version: 3, phase: 'Lobby', deadline: null }).variant).toBeNull();
  });

  it('comes with a snapshot (IKI-16-R5)', () => {
    expect(RoomView.fromSnapshot(snapshot({ phase: 'Writing', variant: 'LargeGroup' })).variant).toBe('LargeGroup');
  });
});

describe('Duo voting', () => {
  const duo = () => RoomView.fromSnapshot(snapshot({ phase: 'Voting', variant: 'Duo', voting: board('p0', ['c1', 'c2']) }));

  it('is a vote on the viewer’s own board (IKI-40-R8)', () => {
    const room = duo();
    expect(room.votingOwnBoard).toBe(true);
    expect(room.checkVote('c1')).toBeNull();
    expect(room.withVote('funniest', 'c2').voting!.myVotes).toEqual({ funniest: 'c2', accurate: null });
  });

  it('is not what a Standard match has, even on the viewer’s own board', () => {
    expect(RoomView.fromSnapshot(snapshot({ phase: 'Voting', variant: 'Standard', voting: board('p0', ['c1']) })).votingOwnBoard).toBe(false);
  });
});

describe('the gallery of a large group', () => {
  const boards = () => [board('p1', ['c1', 'c2'], { myCardIds: ['c2'] }), board('p2', ['c3']), board('p3', ['c4'])];
  const large = () => RoomView.fromSnapshot(snapshot({ phase: 'Voting', variant: 'LargeGroup', gallery: boards(), votesLeft: { funniest: 3, accurate: 3 } }));

  it('holds every board and the votes the viewer has left (IKI-40-R13)', () => {
    const room = large();
    expect(room.voting).toBeNull();
    expect(room.gallery!.map((b) => b.subjectId)).toEqual(['p1', 'p2', 'p3']);
    expect(room.votesLeft).toEqual({ funniest: 3, accurate: 3 });
    expect(RoomView.fromSnapshot(snapshot()).gallery).toBeNull();
  });

  it('says which board a card is on, so that a vote names it (IKI-40-R14)', () => {
    const room = large();
    expect(room.boardHolding('c3')!.subjectId).toBe('p2');
    expect(room.boardHolding('c9')).toBeNull();
    expect(room.checkVote('c3')).toBeNull();
    expect(room.checkVote('c2')).toBe('OwnCardVote');
    expect(room.checkVote('c9')).toBe('CardNotOnBoard');
  });

  it('is replaced whole when the server sends it again after a vote (IKI-40-R13)', () => {
    const next = boards();
    next[1] = board('p2', ['c3'], { myVotes: { funniest: 'c3', accurate: null } });
    const room = applied(large(), { type: 'VotingGalleryShown', version: 2, boards: next, votesLeft: { funniest: 2, accurate: 3 }, deadline: '2026-11-27T10:03:00Z' });

    expect(room.gallery![1]!.myVotes.funniest).toBe('c3');
    expect(room.votesLeft).toEqual({ funniest: 2, accurate: 3 });
    expect(room.deadline).toBe('2026-11-27T10:03:00Z');
  });

  it('keeps count of the players who have used all their votes', () => {
    const room = applied(large(), { type: 'VoteProgressChanged', version: 2, votersDone: 5 });
    expect(room.gallery!.map((b) => b.votersDone)).toEqual([5, 5, 5]);
  });

  it('loses a card the host removes, and is gone when voting is over', () => {
    const room = applied(large(), { type: 'CardRemoved', version: 2, cardId: 'c1' });
    expect(room.gallery![0]!.cards.map((c) => c.cardId)).toEqual(['c2']);

    const after = applied(room, { type: 'PhaseChanged', version: 3, phase: 'Reveal', deadline: '2026-11-27T10:05:15Z' });
    expect(after.gallery).toBeNull();
    expect(after.votesLeft).toBeNull();
  });
});

describe('the reveal of a large group', () => {
  const shown = { subjectId: 'p1', cards: [], boardNumber: 2, boardCount: 9 };
  const reveal = () => RoomView.fromSnapshot(snapshot({ phase: 'Reveal', variant: 'LargeGroup', deadline: '2026-11-27T10:05:15Z', reveal: { ...shown, subjectId: 'p0', boardNumber: 1 } }));

  it('takes the time the next board is due from each board that is revealed (IKI-40-R16)', () => {
    const room = applied(reveal(), { type: 'BoardRevealed', version: 2, board: shown, deadline: '2026-11-27T10:05:30Z' });
    expect(room.deadline).toBe('2026-11-27T10:05:30Z');
    expect(room.reveal!.boardNumber).toBe(2);
  });

  it('has no timer while the host has paused it (IKI-40-R16)', () => {
    expect(reveal().revealPaused).toBe(false);
    const paused = applied(reveal(), { type: 'RevealPauseChanged', version: 2, paused: true, deadline: null });
    expect(paused.revealPaused).toBe(true);
    expect(paused.deadline).toBeNull();
    const again = applied(paused, { type: 'RevealPauseChanged', version: 3, paused: false, deadline: '2026-11-27T10:07:00Z' });
    expect([again.revealPaused, again.deadline]).toEqual([false, '2026-11-27T10:07:00Z']);
  });

  it('keeps the deadline it has when a Standard reveal names none', () => {
    const standard = RoomView.fromSnapshot(snapshot({ phase: 'Reveal', variant: 'Standard', reveal: shown }));
    expect(applied(standard, { type: 'BoardRevealed', version: 2, board: shown }).deadline).toBeNull();
  });
});

describe('the contract', () => {
  it('names the two events the variants add, so that the hub hears them (IKI-16-R2)', () => {
    expect(roomEventTypes).toContain('VotingGalleryShown');
    expect(roomEventTypes).toContain('RevealPauseChanged');
  });
});
