// Requirements: IKI-51-R4, IKI-51-R5, IKI-51-R6, IKI-51-R7, IKI-16-R3, IKI-16-R4, IKI-16-R5, IKI-16-R6
// The stand-in is for looking and clicking (IKI-51-R9). These tests check that it follows the message contract and
// that one person can play a whole match against it. They are not evidence that any rule of the game is implemented.
import { beforeEach, describe, expect, it } from 'vitest';
import { phases, type CommandResult, type Phase, type RoomEvent } from '@/domain/match/contract';
import { roomCodeAlphabet } from '@/domain/match/joining';
import { RoomView } from '@/domain/match/roomView';
import { seeded } from '@/domain/reflection/testSupport';
import { DemoMatchServer, type Scheduler } from './demoMatchServer';

/** A scheduler the test moves forward by hand. */
class ManualScheduler implements Scheduler {
  private jobs: { at: number; run: () => void }[] = [];
  now = 0;
  after(ms: number, run: () => void) {
    const job = { at: this.now + ms, run };
    this.jobs.push(job);
    return () => { this.jobs = this.jobs.filter((j) => j !== job); };
  }
  /** Runs everything due in the next stretch of time, in order, including what those jobs schedule. */
  advance(ms: number) {
    const until = this.now + ms;
    for (;;) {
      const next = this.jobs.filter((j) => j.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.jobs = this.jobs.filter((j) => j !== next);
      this.now = next.at;
      next.run();
    }
    this.now = until;
  }
}

let scheduler: ManualScheduler;
let server: DemoMatchServer;
let events: RoomEvent[];
let room: RoomView | null;
let gaps: number;

beforeEach(() => {
  scheduler = new ManualScheduler();
  server = new DemoMatchServer({ random: seeded(11), now: () => new Date(Date.UTC(2026, 10, 27, 10, 0, 0) + scheduler.now), scheduler });
  events = [];
  room = null;
  gaps = 0;
  // Every event goes through the read model, as it does in the client. A gap would mean the stand-in broke the
  // version rule of the contract.
  server.onEvent((event) => {
    events.push(event);
    if (event.type === 'RoomSnapshot') room = RoomView.fromSnapshot(event.snapshot);
    else if (room) {
      const next = room.apply(event);
      if (next) room = next;
      else gaps++;
    }
  });
});

const view = () => room!;
const accepted = async (result: Promise<CommandResult>) => expect(await result).toEqual({ ok: true });
const refusedWith = async (result: Promise<CommandResult>) => {
  const answer = await result;
  return answer.ok ? 'accepted' : answer.errorCode;
};
const types = () => events.map((e) => e.type);

async function lobbyOfFour() {
  await server.createRoom('Kev');
  for (let i = 0; i < 3; i++) server.addSimulatedPlayer();
}

describe('creating and joining', () => {
  it('creates a room with the caller as host and sends them its snapshot (IKI-16-R5)', async () => {
    const result = await server.createRoom('Kev');
    expect(result.ok && result.roomCode).toMatch(new RegExp(`^[${roomCodeAlphabet}]{5}$`));
    expect(types()).toEqual(['RoomSnapshot']);
    expect([view().phase, view().isHost, view().me!.displayName, view().players.length]).toEqual(['Lobby', true, 'Kev', 1]);
  });

  it('seats simulated players when asked, one event and one version each (IKI-51-R6, IKI-16-R6)', async () => {
    await lobbyOfFour();
    expect(types()).toEqual(['RoomSnapshot', 'PlayerJoined', 'PlayerJoined', 'PlayerJoined']);
    expect(events.map((e) => e.version)).toEqual([1, 2, 3, 4]);
    expect(view().players.map((p) => p.seat)).toEqual([0, 1, 2, 3]);
    expect(new Set(view().players.map((p) => p.displayName)).size).toBe(4);
  });

  it('seats at most 8 players, the most the standard game takes', async () => {
    await server.createRoom('Kev');
    for (let i = 0; i < 12; i++) server.addSimulatedPlayer();
    expect(view().players).toHaveLength(8);
  });

  it('joins a room hosted by a simulated player, so that a guest’s screens can be seen', async () => {
    const result = await server.joinRoom('K7QXM', 'Kev');
    expect(result).toEqual({ ok: true, roomCode: 'K7QXM' });
    expect([view().isHost, view().players.length, view().me!.displayName]).toEqual([false, 4, 'Kev']);
    scheduler.advance(60_000);
    expect(view().phase).toBe('Writing');
  });

  it('refuses a name that is taken or not a name, with words to show (IKI-16-R4)', async () => {
    const taken = await server.joinRoom('K7QXM', 'ana');
    expect(taken.ok ? '' : taken.errorCode).toBe('NameTaken');
    expect(taken.ok ? '' : taken.message).not.toBe('');
    const empty = await server.createRoom('   ');
    expect(empty.ok ? '' : empty.errorCode).toBe('NameInvalid');
    expect(events).toEqual([]);
  });

  it('sends the snapshot again on rejoin, and knows no other room', async () => {
    const created = await server.createRoom('Kev');
    await accepted(server.rejoin(created.ok ? created.roomCode : ''));
    expect(types()).toEqual(['RoomSnapshot', 'RoomSnapshot']);
    expect(await refusedWith(server.rejoin('ZZZZZ'))).toBe('RoomNotFound');
  });

  it('forgets the room when the player leaves', async () => {
    const created = await server.createRoom('Kev');
    await accepted(server.leaveRoom());
    expect(await refusedWith(server.rejoin(created.ok ? created.roomCode : ''))).toBe('RoomNotFound');
  });
});

describe('the lobby', () => {
  it('changes a setting within its limits and refuses one outside them', async () => {
    await lobbyOfFour();
    await accepted(server.updateSettings({ ...view().settings, writingMinutes: 4, showAuthors: false }));
    expect([view().settings.writingMinutes, view().settings.showAuthors]).toEqual([4, false]);
    expect(await refusedWith(server.updateSettings({ ...view().settings, writingMinutes: 12 }))).not.toBe('accepted');
    expect(view().settings.writingMinutes).toBe(4);
  });

  it('removes a player', async () => {
    await lobbyOfFour();
    await accepted(server.removePlayer(view().players[2]!.playerId));
    expect(view().players).toHaveLength(3);
  });

  it('needs three players to start, since it plays the standard game only', async () => {
    await server.createRoom('Kev');
    server.addSimulatedPlayer();
    expect(await refusedWith(server.startMatch())).toBe('TooFewPlayers');
    expect(view().phase).toBe('Lobby');
  });

  it('refuses a guest who tries what only the host may do', async () => {
    await server.joinRoom('K7QXM', 'Kev');
    expect(await refusedWith(server.startMatch())).toBe('NotHost');
    expect(await refusedWith(server.updateSettings(view().settings))).toBe('NotHost');
  });
});

describe('a whole match against simulated players', () => {
  it('can be played to the scores by one person (IKI-51-R6)', async () => {
    await lobbyOfFour();
    await accepted(server.startMatch());
    expect(view().phase).toBe('Writing');
    expect(view().deadline).toBe('2026-11-27T10:06:00.000Z');
    const slots = view().slotsBySubject.flatMap((g) => g.slots);
    expect(slots).toHaveLength(12);
    expect(view().slotsBySubject.map((g) => g.slots.length)).toEqual([4, 4, 4]);

    // The simulated players write on their own; the count rises and no text is sent.
    scheduler.advance(60_000);
    for (const p of view().players.slice(1)) expect(view().progressOf(p.playerId)).toEqual({ playerId: p.playerId, done: 12, total: 12, ready: true });
    expect(view().phase).toBe('Writing');
    expect(await refusedWith(server.placeCard('c1', ['love']))).toBe('WrongPhase');
    expect(await refusedWith(server.saveSlot('not-a-slot', 'x'))).toBe('NotYourSlot');
    expect(await refusedWith(server.saveSlot(slots[0]!.slotId, 'x'.repeat(81)))).toBe('TextInvalid');

    for (const s of slots.slice(0, 9)) await accepted(server.saveSlot(s.slotId, `About ${view().nameOf(s.subjectId)}`));
    expect(view().progressOf(view().me!.playerId)!.done).toBe(9);
    await accepted(server.setReady(true));

    expect(view().phase).toBe('Building');
    expect(view().hand).toHaveLength(12);
    expect(view().hand.every((c) => c.authorId === '')).toBe(true);
    expect(view().choiceLimit).toBe(6);
    for (const c of view().hand.slice(0, 6)) await accepted(server.placeCard(c.cardId, [c.suggestedCircle, 'love']));
    expect(await refusedWith(server.placeCard(view().hand[6]!.cardId, ['love']))).toBe('ChoiceLimitReached');
    expect(await refusedWith(server.placeCard('nobody-s-card', ['love']))).toBe('NotYourCard');
    scheduler.advance(60_000);
    expect(view().phase).toBe('Building');
    await accepted(server.submitBoard());

    expect(view().phase).toBe('Voting');
    let boards = 0;
    while (view().phase === 'Voting') {
      boards++;
      const board = view().voting!;
      expect(board.cards.every((c) => c.authorId === '')).toBe(true);
      scheduler.advance(10_000);
      if (view().phase !== 'Voting' || view().voting!.subjectId !== board.subjectId) continue;
      const mine = board.cards.find((c) => board.myCardIds.includes(c.cardId));
      if (mine) expect(await refusedWith(server.castVote(board.subjectId, 'funniest', mine.cardId))).toBe('OwnCardVote');
      expect(await refusedWith(server.castVote(board.subjectId, 'funniest', 'not-on-the-board'))).toBe('CardNotOnBoard');
      const other = board.cards.find((c) => !board.myCardIds.includes(c.cardId))!;
      await accepted(server.castVote(board.subjectId, 'funniest', other.cardId));
      await accepted(server.castVote(board.subjectId, 'accurate', other.cardId));
    }
    expect(boards).toBe(4);

    expect(view().phase).toBe('Reveal');
    expect(view().reveal!.boardCount).toBe(4);
    expect(view().reveal!.cards.every((c) => c.authorId !== '')).toBe(true);
    for (let i = 0; i < 4; i++) await accepted(server.nextReveal());

    expect(view().phase).toBe('Scores');
    const scores = view().scores!;
    expect(scores.leaderboard).toHaveLength(4);
    for (const row of scores.leaderboard) expect(row.fromChoices + row.fromFunniest + row.fromAccurate).toBe(row.total);
    expect(scores.leaderboard.filter((row) => row.winner).length).toBeGreaterThan(0);
    expect(view().myBoard).toHaveLength(6);
    expect(gaps).toBe(0);

    await accepted(server.playAgain());
    expect([view().phase, view().players.length, view().scores, view().players.map((p) => p.score)]).toEqual(['Lobby', 4, null, [0, 0, 0, 0]]);
    expect(gaps).toBe(0);
  });

  it('moves on by itself when a phase’s time runs out', async () => {
    await lobbyOfFour();
    await server.startMatch();
    scheduler.advance(6 * 60_000);
    expect(view().phase).toBe('Building');
    scheduler.advance(3 * 60_000);
    expect(['Voting', 'Reveal']).toContain(view().phase);
    expect(gaps).toBe(0);
  });

  it('is run by the simulated host when the player is a guest', async () => {
    await server.joinRoom('K7QXM', 'Kev');
    scheduler.advance(30 * 60_000);
    expect(view().phase).toBe('Scores');
    expect(await refusedWith(server.playAgain())).toBe('NotHost');
    expect(gaps).toBe(0);
  });

  it('hides authors at the reveal when the setting is off', async () => {
    await lobbyOfFour();
    await server.updateSettings({ ...view().settings, showAuthors: false });
    server.jumpTo('Reveal');
    expect(view().reveal!.cards.length).toBeGreaterThan(0);
    expect(view().reveal!.cards.every((c) => c.authorId === '')).toBe(true);
  });

  it('lets the host remove a card at the reveal', async () => {
    await lobbyOfFour();
    server.jumpTo('Reveal');
    const cardId = view().reveal!.cards[0]!.cardId;
    await accepted(server.removeCard(cardId));
    expect(view().reveal!.cards.some((c) => c.cardId === cardId)).toBe(false);
    expect(gaps).toBe(0);
  });
});

describe('jumping to a phase', () => {
  it.each(phases.filter((p) => p !== 'Lobby'))('shows %s with sample data, from a new room (IKI-51-R7)', async (phase: Phase) => {
    await server.createRoom('Kev');
    server.jumpTo(phase);
    expect(view().phase).toBe(phase);
    expect(view().players.length).toBeGreaterThanOrEqual(4);
    expect(events.at(-1)!.type).toBe('RoomSnapshot');
    if (phase === 'Writing') expect(view().slotsBySubject.length).toBeGreaterThan(0);
    if (phase === 'Building') expect(view().hand.length).toBeGreaterThan(0);
    if (phase === 'Voting') expect(view().voting!.cards.length).toBeGreaterThan(0);
    if (phase === 'Reveal') expect(view().reveal!.cards.length).toBeGreaterThan(0);
    if (phase === 'Scores') expect([view().scores!.leaderboard.length, view().myBoard.length > 0]).toEqual([view().players.length, true]);
  });

  it('carries on from there: the simulated players keep playing', async () => {
    await server.createRoom('Kev');
    server.jumpTo('Writing');
    scheduler.advance(60_000);
    expect(view().progress.filter((p) => p.ready)).toHaveLength(view().players.length - 1);
    expect(gaps).toBe(0);
  });

  it('goes back to an earlier phase by starting a new match', async () => {
    await server.createRoom('Kev');
    server.jumpTo('Scores');
    server.jumpTo('Building');
    expect([view().phase, view().scores]).toEqual(['Building', null]);
    server.jumpTo('Lobby');
    expect([view().phase, view().hand]).toEqual(['Lobby', []]);
  });

  it('does nothing when the player is in no room', () => {
    expect(() => server.jumpTo('Voting')).not.toThrow();
    expect(events).toEqual([]);
  });
});
