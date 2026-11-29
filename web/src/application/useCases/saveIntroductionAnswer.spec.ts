// Requirements: IKI-57-R5, IKI-57-R6, IKI-57-R7, IKI-57-R9, IKI-57-R10, IKI-26-R4, IKI-34-R18
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { defaultSettings, type CommandResult, type IntroductionDto, type RoomEvent, type RoomResult, type RoomSnapshot } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { snapshot } from '@/domain/match/testSupport';
import { seeded } from '@/domain/reflection/testSupport';
import { providePorts } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { createRoom } from './createRoom';
import { saveIntroductionAnswer } from './saveIntroductionAnswer';
import { updateSettings } from './updateSettings';

const ok: CommandResult = { ok: true };
const introduction: IntroductionDto = {
  questions: [
    { questionId: 'bio-1', kind: 'biographical', text: 'What do you do for work, or what did you study?' },
    { questionId: 'people-1', kind: 'interpersonal', text: 'What do friends come to you for?' },
  ],
  answered: [], myAnswers: [], subjectAnswers: [],
};
const on = { ...defaultSettings, introductions: true };

/** A gateway that records what it is sent and answers as it is told to. */
class FakeGateway implements MatchGateway {
  sent: unknown[][] = [];
  answer: CommandResult = ok;
  room: RoomSnapshot = snapshot();
  private listeners: ((event: RoomEvent) => void)[] = [];
  private record(...call: unknown[]): Promise<CommandResult> { this.sent.push(call); return Promise.resolve(this.answer); }
  async createRoom(): Promise<RoomResult> {
    for (const listener of [...this.listeners]) listener({ type: 'RoomSnapshot', version: this.room.version, snapshot: this.room });
    return { ok: true, roomCode: this.room.roomCode };
  }
  joinRoom() { return this.createRoom(); }
  rejoin() { return this.record('Rejoin'); }
  leaveRoom() { return this.record('LeaveRoom'); }
  updateSettings(settings: unknown) { return this.record('UpdateSettings', settings); }
  removePlayer() { return this.record('RemovePlayer'); }
  saveIntroduction(questionId: string, text: string) { return this.record('SaveIntroduction', questionId, text); }
  startMatch() { return this.record('StartMatch'); }
  saveSlot() { return this.record('SaveSlot'); }
  setReady() { return this.record('SetReady'); }
  placeCard() { return this.record('PlaceCard'); }
  submitBoard() { return this.record('SubmitBoard'); }
  castVote() { return this.record('CastVote'); }
  nextReveal() { return this.record('NextReveal'); }
  removeCard() { return this.record('RemoveCard'); }
  playAgain() { return this.record('PlayAgain'); }
  onEvent(listener: (event: RoomEvent) => void) {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter((l) => l !== listener); };
  }
}

let gateway: FakeGateway;
const room = () => useRoomStore().room!;
const error = () => useRoomStore().error;

async function seated(more: Partial<RoomSnapshot> = {}) {
  gateway.room = snapshot({ settings: on, introduction, ...more });
  await createRoom('Ana');
  gateway.sent = [];
}

beforeEach(() => {
  setActivePinia(createPinia());
  gateway = new FakeGateway();
  providePorts({
    soloGames: { load: () => null, save: () => undefined, remove: () => undefined },
    random: seeded(4),
    match: gateway,
    demo: { addSimulatedPlayer: () => undefined, jumpTo: () => undefined },
  });
});

describe('saveIntroductionAnswer', () => {
  it('sends the answer, and puts it and the player’s count in the room once the server accepts it (IKI-57-R5)', async () => {
    await seated();
    expect(await saveIntroductionAnswer('bio-1', 'I teach maths')).toBeNull();
    expect(gateway.sent).toEqual([['SaveIntroduction', 'bio-1', 'I teach maths']]);
    expect(room().myIntroductionAnswer('bio-1')).toBe('I teach maths');
    expect(room().answeredBy('p0')).toBe(1);
    expect(error()).toBeNull();
  });

  it('sends an empty answer, which takes the answer back (IKI-57-R7)', async () => {
    await seated({ introduction: { ...introduction, myAnswers: [{ playerId: 'p0', questionId: 'bio-1', text: 'I teach maths' }], answered: [{ playerId: 'p0', answered: 1 }] } });
    expect(await saveIntroductionAnswer('bio-1', '')).toBeNull();
    expect(gateway.sent).toEqual([['SaveIntroduction', 'bio-1', '']]);
    expect(room().myIntroductionAnswer('bio-1')).toBe('');
    expect(room().answeredBy('p0')).toBe(0);
  });

  it('does not send an answer the server would refuse (IKI-57-R6, IKI-57-R9, IKI-57-R10, IKI-34-R18)', async () => {
    await seated();
    expect(await saveIntroductionAnswer('bio-1', 'x'.repeat(121))).toBe('TextInvalid');
    expect(error()?.errorCode).toBe('TextInvalid');
    await seated({ settings: { ...defaultSettings } });
    expect(await saveIntroductionAnswer('bio-1', 'Hello')).toBe('IntroductionsOff');
    await seated({ phase: 'Writing' });
    expect(await saveIntroductionAnswer('bio-1', 'Hello')).toBe('WrongPhase');
    expect(gateway.sent).toEqual([]);
  });

  it('keeps the server’s refusal for the screen, and leaves the room as it was', async () => {
    await seated();
    gateway.answer = { ok: false, errorCode: 'IntroductionsOff', message: 'Introductions are turned off in this room.' };
    expect(await saveIntroductionAnswer('bio-1', 'I teach maths')).toBe('IntroductionsOff');
    expect(error()).toEqual({ errorCode: 'IntroductionsOff', message: 'Introductions are turned off in this room.' });
    expect(room().myIntroductionAnswer('bio-1')).toBe('');
  });

  it('turns introductions on through the settings, as any other setting (IKI-57-R1)', async () => {
    await seated({ settings: { ...defaultSettings } });
    expect(await updateSettings({ ...room().settings, introductions: true })).toBeNull();
    expect(gateway.sent).toEqual([['UpdateSettings', { ...defaultSettings, introductions: true }]]);
  });
});
