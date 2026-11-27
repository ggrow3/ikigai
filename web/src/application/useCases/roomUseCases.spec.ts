// Requirements: IKI-16-R4, IKI-16-R7, IKI-17-R3, IKI-17-R6, IKI-17-R8, IKI-20-R5, IKI-21-R5, IKI-23-R6, IKI-26-R4, IKI-26-R5, IKI-34-R18,
// IKI-34-R20, IKI-51-R6, IKI-51-R7
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CommandResult, ErrorCode, RoomEvent, RoomResult, RoomSnapshot } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { card, player, slot, snapshot } from '@/domain/match/testSupport';
import type { SoloGame } from '@/domain/reflection/soloGame';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { useSoloStore } from '../stores/soloStore';
import { addSimulatedPlayer } from './addSimulatedPlayer';
import { castVote } from './castVote';
import { createRoom } from './createRoom';
import { enterRoom } from './enterRoom';
import { joinRoom } from './joinRoom';
import { jumpToPhase } from './jumpToPhase';
import { leaveRoom } from './leaveRoom';
import { nextReveal } from './nextReveal';
import { placeCard } from './placeCard';
import { playAgain } from './playAgain';
import { removeCard } from './removeCard';
import { removePlayer } from './removePlayer';
import { saveBoardToSoloGame } from './saveBoardToSoloGame';
import { saveSlot } from './saveSlot';
import { setReady } from './setReady';
import { startMatch } from './startMatch';
import { submitBoard } from './submitBoard';
import { updateSettings } from './updateSettings';

const ok: CommandResult = { ok: true };
const refusal = (errorCode: ErrorCode): CommandResult => ({ ok: false, errorCode, message: `${errorCode} from the server` });

/** A gateway that records what it is sent, answers as it is told to, and sends the events it is given. */
class FakeGateway implements MatchGateway {
  sent: unknown[][] = [];
  answer: CommandResult = ok;
  /** The snapshot sent when a room is created, joined or rejoined. */
  room: RoomSnapshot = snapshot();
  private listeners: ((event: RoomEvent) => void)[] = [];

  emit(event: RoomEvent) { for (const listener of [...this.listeners]) listener(event); }
  private record(...call: unknown[]): Promise<CommandResult> { this.sent.push(call); return Promise.resolve(this.answer); }
  private seat(...call: unknown[]): Promise<RoomResult> {
    this.sent.push(call);
    if (!this.answer.ok) return Promise.resolve(this.answer);
    this.emit({ type: 'RoomSnapshot', version: this.room.version, snapshot: this.room });
    return Promise.resolve({ ok: true, roomCode: this.room.roomCode });
  }

  createRoom(name: string) { return this.seat('CreateRoom', name); }
  joinRoom(code: string, name: string) { return this.seat('JoinRoom', code, name); }
  async rejoin(code: string) {
    this.sent.push(['Rejoin', code]);
    if (this.answer.ok) this.emit({ type: 'RoomSnapshot', version: this.room.version, snapshot: this.room });
    return this.answer;
  }
  leaveRoom() { return this.record('LeaveRoom'); }
  updateSettings(settings: unknown) { return this.record('UpdateSettings', settings); }
  removePlayer(id: string) { return this.record('RemovePlayer', id); }
  startMatch() { return this.record('StartMatch'); }
  saveSlot(id: string, text: string) { return this.record('SaveSlot', id, text); }
  setReady(ready: boolean) { return this.record('SetReady', ready); }
  placeCard(id: string, circles: readonly string[]) { return this.record('PlaceCard', id, [...circles]); }
  submitBoard() { return this.record('SubmitBoard'); }
  castVote(subject: string, category: string, id: string) { return this.record('CastVote', subject, category, id); }
  nextReveal() { return this.record('NextReveal'); }
  removeCard(id: string) { return this.record('RemoveCard', id); }
  playAgain() { return this.record('PlayAgain'); }
  onEvent(listener: (event: RoomEvent) => void) {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter((l) => l !== listener); };
  }
}

let gateway: FakeGateway;
let savedSolo: SoloGame | null;
let demoCalls: unknown[][];
const room = () => useRoomStore().room!;
const error = () => useRoomStore().error;

beforeEach(() => {
  setActivePinia(createPinia());
  gateway = new FakeGateway();
  savedSolo = null;
  demoCalls = [];
  providePorts({
    soloGames: { load: () => savedSolo, save: (game) => { savedSolo = game; }, remove: () => { savedSolo = null; } },
    random: seeded(4),
    match: gateway,
    demo: { addSimulatedPlayer: () => demoCalls.push(['add']), jumpTo: (phase) => demoCalls.push(['jump', phase]) },
  });
});

/** Seats the viewer in the room the gateway holds. */
async function seated(more: Partial<RoomSnapshot> = {}) {
  gateway.room = snapshot(more);
  await createRoom('Ana');
  gateway.sent = [];
}

describe('createRoom and joinRoom', () => {
  it('creates a room, shows it and says which room it is (IKI-17-R3)', async () => {
    expect(await createRoom('  Ana ')).toBe('K7QXM');
    expect(gateway.sent).toEqual([['CreateRoom', 'Ana']]);
    expect(room().code).toBe('K7QXM');
    expect(error()).toBeNull();
  });

  it('joins with the code as typed: lower case and spaces are fine (IKI-17-R8)', async () => {
    expect(await joinRoom(' k7qxm ', 'Sam')).toBe('K7QXM');
    expect(gateway.sent).toEqual([['JoinRoom', 'K7QXM', 'Sam']]);
    expect(room().code).toBe('K7QXM');
  });

  it('sees a name that cannot be right before anything is sent (IKI-34-R18)', async () => {
    expect(await createRoom('   ')).toBeNull();
    expect(await joinRoom('K7QXM', 'x'.repeat(21))).toBeNull();
    expect(gateway.sent).toEqual([]);
    expect(error()!.errorCode).toBe('NameInvalid');
  });

  it('sees a code that cannot be a room code before anything is sent', async () => {
    expect(await joinRoom('K7', 'Sam')).toBeNull();
    expect(gateway.sent).toEqual([]);
    expect(error()!.errorCode).toBe('RoomNotFound');
  });

  it('keeps the server’s refusal to explain it, and seats nobody (IKI-17-R6, IKI-16-R4)', async () => {
    gateway.answer = refusal('NameTaken');
    expect(await joinRoom('K7QXM', 'Sam')).toBeNull();
    expect(error()).toEqual({ errorCode: 'NameTaken', message: 'NameTaken from the server' });
    expect(useRoomStore().room).toBeNull();
  });

  it('clears an old refusal when the next command is accepted', async () => {
    gateway.answer = refusal('RoomFull');
    await joinRoom('K7QXM', 'Sam');
    gateway.answer = ok;
    await joinRoom('K7QXM', 'Sam');
    expect(error()).toBeNull();
  });
});

describe('enterRoom', () => {
  it('asks for the room’s snapshot when the player opens its address (IKI-26-R7)', async () => {
    expect(await enterRoom('K7QXM')).toBe(true);
    expect(gateway.sent).toEqual([['Rejoin', 'K7QXM']]);
    expect(room().code).toBe('K7QXM');
  });

  it('asks for nothing when the player is already in that room, so the seat is kept (IKI-26-R8)', async () => {
    await seated();
    expect(await enterRoom('K7QXM')).toBe(true);
    expect(gateway.sent).toEqual([]);
  });

  it('says the player is not seated when the server does not know them, and shows no error for it', async () => {
    gateway.answer = refusal('RoomNotFound');
    expect(await enterRoom('K7QXM')).toBe(false);
    expect(useRoomStore().room).toBeNull();
    expect(error()).toBeNull();
  });

  it('forgets another room the player was in', async () => {
    await seated();
    gateway.answer = refusal('RoomNotFound');
    expect(await enterRoom('ZZZZZ')).toBe(false);
    expect(useRoomStore().room).toBeNull();
  });
});

describe('events', () => {
  it('are applied to the room in version order (IKI-26-R5)', async () => {
    await seated();
    gateway.emit({ type: 'PlayerJoined', version: 2, player: player(4, 'Eve') });
    gateway.emit({ type: 'PhaseChanged', version: 3, phase: 'Writing', deadline: null });
    expect([room().players.length, room().phase, room().version]).toEqual([5, 'Writing', 3]);
  });

  it('ask for a fresh snapshot when a version was missed, and take it (IKI-16-R7)', async () => {
    await seated();
    gateway.room = snapshot({ version: 7, phase: 'Voting' });
    gateway.emit({ type: 'PlayerJoined', version: 5, player: player(4, 'Eve') });
    await Promise.resolve();
    expect(gateway.sent).toEqual([['Rejoin', 'K7QXM']]);
    expect([room().version, room().phase]).toEqual([7, 'Voting']);
  });

  it('are ignored while the player is in no room, unless they are a snapshot', () => {
    providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
    void enterRoom('K7QXM');
    useRoomStore().replace(null);
    gateway.emit({ type: 'PlayerLeft', version: 2, playerId: 'p1' });
    expect(useRoomStore().room).toBeNull();
  });

  it('are heard once, however many rooms are opened', async () => {
    await seated();
    await enterRoom('K7QXM');
    await joinRoom('K7QXM', 'Ana');
    gateway.emit({ type: 'PlayerJoined', version: 2, player: player(4, 'Eve') });
    gateway.emit({ type: 'PlayerJoined', version: 3, player: player(5, 'Flo') });
    expect(room().players).toHaveLength(6);
  });
});

describe('the commands of a match', () => {
  it('each send their command with what it carries (IKI-26-R4, IKI-34-R20)', async () => {
    await seated({ phase: 'Voting', voting: { subjectId: 'p1', boardNumber: 1, boardCount: 1, votersDone: 0, votersExpected: 4, cards: [card('c1', 'Wifi', 'good', ['good'])], myVotes: { funniest: null, accurate: null }, myCardIds: [] } });
    const settings = { ...room().settings, writingMinutes: 4 };
    expect(await updateSettings(settings)).toBeNull();
    await removePlayer('p3');
    await startMatch();
    await setReady(true);
    await submitBoard();
    await castVote('funniest', 'c1');
    await nextReveal();
    await removeCard('c1');
    await playAgain();
    expect(gateway.sent).toEqual([
      ['UpdateSettings', settings], ['RemovePlayer', 'p3'], ['StartMatch'], ['SetReady', true], ['SubmitBoard'], ['CastVote', 'p1', 'funniest', 'c1'],
      ['NextReveal'], ['RemoveCard', 'c1'], ['PlayAgain']]);
  });

  it('give back the server’s refusal and keep it for the screen (IKI-16-R4)', async () => {
    await seated();
    gateway.answer = refusal('TooFewPlayers');
    expect(await startMatch()).toBe('TooFewPlayers');
    expect(error()!.message).toBe('TooFewPlayers from the server');
  });

  it('keep a slot’s text once the server has accepted it, and not when it has not', async () => {
    await seated({ phase: 'Writing', mySlots: [slot('s1', 'p1', 'love')] });
    expect(await saveSlot('s1', 'Dancing')).toBeNull();
    expect(room().slotsBySubject[0]!.slots[0]!.text).toBe('Dancing');
    gateway.answer = refusal('TextInvalid');
    expect(await saveSlot('s1', 'x'.repeat(90))).toBe('TextInvalid');
    expect(room().slotsBySubject[0]!.slots[0]!.text).toBe('Dancing');
  });

  it('place a card once the server has accepted it', async () => {
    await seated({ phase: 'Building', myHand: [card('c1', 'Wifi', 'good'), card('c2', 'Napping', 'love')], choiceLimit: 1 });
    expect(await placeCard('c1', ['paid', 'good'])).toBeNull();
    expect(gateway.sent).toEqual([['PlaceCard', 'c1', ['paid', 'good']]]);
    expect(room().chosenCards.map((c) => c.circles)).toEqual([['good', 'paid']]);
  });

  it('see a choice beyond the limit before it is sent (IKI-20-R5, IKI-34-R18)', async () => {
    await seated({ phase: 'Building', myHand: [card('c1', 'Wifi', 'good', ['good']), card('c2', 'Napping', 'love')], choiceLimit: 1 });
    expect(await placeCard('c2', ['love'])).toBe('ChoiceLimitReached');
    expect(gateway.sent).toEqual([]);
    expect(error()!.errorCode).toBe('ChoiceLimitReached');
    expect(await placeCard('c1', [])).toBeNull();
    expect(error()).toBeNull();
  });

  it('remember a vote once it is accepted, and see a vote for an own card before it is sent (IKI-21-R5)', async () => {
    await seated({ phase: 'Voting', voting: { subjectId: 'p1', boardNumber: 1, boardCount: 1, votersDone: 0, votersExpected: 4,
      cards: [card('c1', 'Wifi', 'good', ['good']), card('c2', 'Napping', 'love', ['love'])], myVotes: { funniest: null, accurate: null }, myCardIds: ['c2'] } });
    expect(await castVote('accurate', 'c2')).toBe('OwnCardVote');
    expect(gateway.sent).toEqual([]);
    expect(await castVote('accurate', 'c1')).toBeNull();
    expect(room().voting!.myVotes).toEqual({ funniest: null, accurate: 'c1' });
  });

  it('are refused as the wrong moment when the player is in no room, and send nothing', async () => {
    expect(await startMatch()).toBe('WrongPhase');
    expect(await placeCard('c1', ['love'])).toBe('WrongPhase');
    expect(gateway.sent).toEqual([]);
  });

  it('leave the room and forget it', async () => {
    await seated();
    expect(await leaveRoom()).toBeNull();
    expect(gateway.sent).toEqual([['LeaveRoom']]);
    expect(useRoomStore().room).toBeNull();
  });
});

describe('saveBoardToSoloGame', () => {
  const board = [card('c1', 'Fixing wifi', 'good', ['good', 'needs'], 'p1'), card('c2', 'Napping', 'love', ['love'], 'p2')];

  it('adds the player’s chosen cards to their solo game as cards from a friend (IKI-23-R6)', async () => {
    await seated({ phase: 'Scores', boards: [{ subjectId: 'p0', cards: board, submitted: true }, { subjectId: 'p1', cards: [card('c9', 'Other', 'paid', ['paid'])], submitted: true }] });
    expect(saveBoardToSoloGame()).toBe(2);
    expect(savedSolo!.cards.map((c) => [c.text.value, c.source, c.circles.key])).toEqual([['Fixing wifi', 'friend', 'good+needs'], ['Napping', 'friend', 'love']]);
    expect(useSoloStore().game).toBe(savedSolo);
  });

  it('adds them to the saved solo game when there is one, and keeps what it had', async () => {
    const { startSoloGame } = await import('./startSoloGame');
    const { keepOwnCard } = await import('./keepOwnCard');
    startSoloGame('full');
    keepOwnCard('Restoring old bikes', ['good']);
    useSoloStore().replace(null);
    await seated({ phase: 'Scores', boards: [{ subjectId: 'p0', cards: board, submitted: true }] });
    expect(saveBoardToSoloGame()).toBe(2);
    expect(savedSolo!.mode).toBe('full');
    expect(savedSolo!.cards.map((c) => c.source)).toEqual(['own', 'friend', 'friend']);
    expect(savedSolo!.cards.map((c) => c.id)).toEqual([1, 2, 3]);
  });

  it('adds nothing when the player chose no cards', async () => {
    await seated({ phase: 'Scores' });
    expect(saveBoardToSoloGame()).toBe(0);
    expect(savedSolo).toBeNull();
  });
});

describe('the demo controls', () => {
  it('ask the stand-in for a simulated player and for a jump to a phase (IKI-51-R6, IKI-51-R7)', () => {
    addSimulatedPlayer();
    jumpToPhase('Voting');
    expect(demoCalls).toEqual([['add'], ['jump', 'Voting']]);
  });

  it('do nothing when the client is not in demo mode', () => {
    providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
    expect(() => { addSimulatedPlayer(); jumpToPhase('Scores'); }).not.toThrow();
  });
});
