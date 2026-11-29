// Requirements: IKI-57-R2, IKI-57-R5, IKI-57-R7, IKI-57-R8, IKI-57-R9, IKI-57-R10, IKI-57-R11, IKI-57-R18, IKI-51-R4, IKI-51-R6
// The stand-in lets the introductions be seen and clicked through in demo mode (IKI-51-R9). These tests check that
// it follows the message contract. They are not evidence that any rule is implemented: the server decides those.
import { beforeEach, describe, expect, it } from 'vitest';
import { defaultSettings, type RoomEvent } from '@/domain/match/contract';
import { RoomView } from '@/domain/match/roomView';
import { seeded } from '@/domain/reflection/testSupport';
import { DemoMatchServer, type Scheduler } from './demoMatchServer';
import { sampleAnswers, sampleQuestions } from './sampleIntroductions';

class ManualScheduler implements Scheduler {
  private jobs: { at: number; run: () => void }[] = [];
  now = 0;
  after(ms: number, run: () => void) {
    const job = { at: this.now + ms, run };
    this.jobs.push(job);
    return () => { this.jobs = this.jobs.filter((j) => j !== job); };
  }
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
const view = () => room!;
const on = { ...defaultSettings, introductions: true };

beforeEach(async () => {
  scheduler = new ManualScheduler();
  server = new DemoMatchServer({ random: seeded(11), now: () => new Date(Date.UTC(2026, 10, 28, 10, 0, 0) + scheduler.now), scheduler });
  events = [];
  room = null;
  gaps = 0;
  server.onEvent((event) => {
    events.push(event);
    if (event.type === 'RoomSnapshot') room = RoomView.fromSnapshot(event.snapshot);
    else if (room) {
      const next = room.apply(event);
      if (next) room = next;
      else gaps++;
    }
  });
  await server.createRoom('Kev');
  server.addSimulatedPlayer();
  server.addSimulatedPlayer();
});

describe('the sample questions', () => {
  it('are eight of each kind, each with sample answers no longer than an answer may be (IKI-57-R2)', () => {
    expect(sampleQuestions.filter((q) => q.kind === 'biographical')).toHaveLength(8);
    expect(sampleQuestions.filter((q) => q.kind === 'interpersonal')).toHaveLength(8);
    expect(new Set(sampleQuestions.map((q) => q.questionId)).size).toBe(16);
    for (const question of sampleQuestions) {
      expect(sampleAnswers[question.questionId]!.length).toBeGreaterThan(0);
      for (const answer of sampleAnswers[question.questionId]!) expect(answer.length).toBeLessThanOrEqual(120);
    }
  });
});

describe('introductions in demo mode', () => {
  it('are off in a new room, which then says nothing of them', () => {
    expect(view().introductionsOn).toBe(false);
    expect(view().introductionQuestions).toEqual([]);
    expect(events.filter((e) => e.type === 'RoomSnapshot').every((e) => e.type === 'RoomSnapshot' && e.snapshot.introduction === undefined)).toBe(true);
  });

  it('choose three questions of each kind when the host turns them on, and keep them (IKI-57-R2)', async () => {
    expect(await server.updateSettings(on)).toEqual({ ok: true });
    const first = view().introductionQuestions.map((q) => q.questionId);
    expect(view().introductionsOn).toBe(true);
    expect(first).toHaveLength(6);
    expect(view().introductionQuestions.filter((q) => q.kind === 'biographical')).toHaveLength(3);
    expect(view().introductionQuestions.filter((q) => q.kind === 'interpersonal')).toHaveLength(3);
    await server.updateSettings({ ...defaultSettings, introductions: false });
    await server.updateSettings(on);
    expect(view().introductionQuestions.map((q) => q.questionId)).toEqual(first);
    expect(gaps).toBe(0);
  });

  it('refuse an answer while they are off, one that is too long, and one to a question the room does not ask (IKI-57-R9)', async () => {
    expect(await server.saveIntroduction('bio-1', 'Too soon')).toMatchObject({ ok: false, errorCode: 'IntroductionsOff' });
    await server.updateSettings(on);
    const asked = view().introductionQuestions[0]!.questionId;
    const notAsked = sampleQuestions.find((q) => !view().introductionQuestions.some((mine) => mine.questionId === q.questionId))!.questionId;
    expect(await server.saveIntroduction(asked, 'x'.repeat(121))).toMatchObject({ ok: false, errorCode: 'TextInvalid' });
    expect(await server.saveIntroduction(notAsked, 'Hello')).toMatchObject({ ok: false, errorCode: 'TextInvalid' });
    expect(view().answeredBy('you')).toBe(0);
  });

  it('count the player’s answers, and take one back when it is saved empty (IKI-57-R5, IKI-57-R7, IKI-57-R8)', async () => {
    await server.updateSettings(on);
    const [first, second] = view().introductionQuestions.map((q) => q.questionId);
    expect(await server.saveIntroduction(first!, '  I   teach maths ')).toEqual({ ok: true });
    expect(await server.saveIntroduction(second!, 'Dens')).toEqual({ ok: true });
    expect(view().answeredBy('you')).toBe(2);
    expect(await server.saveIntroduction(second!, '')).toEqual({ ok: true });
    expect(view().answeredBy('you')).toBe(1);
    // The count is all an event says: no event carries the words.
    expect(JSON.stringify(events.filter((e) => e.type === 'IntroductionChanged'))).not.toContain('teach maths');
    await server.rejoin(view().code);
    expect(view().myIntroductionAnswer(first!)).toBe('I teach maths');
    expect(gaps).toBe(0);
  });

  it('have the simulated players answer over time, also one who joins later (IKI-51-R6)', async () => {
    await server.updateSettings(on);
    const bots = view().players.filter((p) => p.playerId !== 'you');
    expect(bots.map((b) => view().answeredBy(b.playerId))).toEqual([0, 0]);
    scheduler.advance(1500);
    expect(bots.some((b) => view().answeredBy(b.playerId) > 0)).toBe(true);
    scheduler.advance(10_000);
    expect(bots.map((b) => view().answeredBy(b.playerId))).toEqual([6, 6]);
    server.addSimulatedPlayer();
    scheduler.advance(10_000);
    expect(view().players.map((p) => view().answeredBy(p.playerId))).toEqual([0, 6, 6, 6]);
    expect(gaps).toBe(0);
  });

  it('send the player the others’ answers when the match starts, and not before (IKI-57-R11)', async () => {
    await server.updateSettings(on);
    scheduler.advance(10_000);
    expect(events.some((e) => e.type === 'IntroductionsShown')).toBe(false);
    const bot = view().players[1]!;
    expect(view().introductionOf(bot.playerId)).toEqual([]);
    expect(await server.startMatch()).toEqual({ ok: true });
    expect(view().phase).toBe('Writing');
    expect(view().introductionOf(bot.playerId)).toHaveLength(6);
    expect(view().introductionOf('you')).toEqual([]);
    expect(await server.saveIntroduction(view().introductionQuestions[0]!.questionId, 'Too late')).toMatchObject({ ok: false, errorCode: 'WrongPhase' });
    await server.rejoin(view().code);
    expect(view().introductionOf(bot.playerId)).toHaveLength(6);
    expect(gaps).toBe(0);
  });

  it('send no answers when the match starts with introductions turned off again (IKI-57-R17)', async () => {
    await server.updateSettings(on);
    scheduler.advance(10_000);
    await server.updateSettings({ ...defaultSettings, introductions: false });
    await server.startMatch();
    expect(events.some((e) => e.type === 'IntroductionsShown')).toBe(false);
    await server.rejoin(view().code);
    expect(view().introductionOf(view().players[1]!.playerId)).toEqual([]);
  });

  it('keep the questions and the answers when the host plays again (IKI-57-R18)', async () => {
    await server.updateSettings(on);
    const asked = view().introductionQuestions.map((q) => q.questionId);
    await server.saveIntroduction(asked[0]!, 'I teach maths');
    server.jumpTo('Scores');
    expect(await server.playAgain()).toEqual({ ok: true });
    expect(view().phase).toBe('Lobby');
    expect(view().introductionQuestions.map((q) => q.questionId)).toEqual(asked);
    expect(view().myIntroductionAnswer(asked[0]!)).toBe('I teach maths');
    expect(await server.saveIntroduction(asked[0]!, 'I teach physics')).toEqual({ ok: true });
  });

  it('fill in the simulated players’ answers when the demo jumps ahead from the lobby', async () => {
    await server.updateSettings(on);
    server.jumpTo('Writing');
    expect(view().players.filter((p) => p.playerId !== 'you').every((p) => view().introductionOf(p.playerId).length === 6)).toBe(true);
  });
});
