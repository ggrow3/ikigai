// Requirements: IKI-57-R1, IKI-57-R3, IKI-57-R6, IKI-57-R7, IKI-57-R8, IKI-57-R9, IKI-57-R10, IKI-57-R11, IKI-57-R12, IKI-57-R18, IKI-34-R17
import { describe, expect, it } from 'vitest';
import { defaultSettings, roomEventTypes, type IntroductionDto, type RoomSnapshot } from './contract';
import { RoomView } from './roomView';
import { slot, snapshot } from './testSupport';

const questions = [
  { questionId: 'bio-1', kind: 'biographical' as const, text: 'What do you do for work, or what did you study?' },
  { questionId: 'bio-2', kind: 'biographical' as const, text: 'What did you love doing when you were ten?' },
  { questionId: 'people-1', kind: 'interpersonal' as const, text: 'What do friends come to you for?' },
];
const introduction = (more: Partial<IntroductionDto> = {}): IntroductionDto => ({ questions, answered: [], myAnswers: [], subjectAnswers: [], ...more });
const on = { ...defaultSettings, introductions: true };
const view = (more: Partial<RoomSnapshot> = {}) => RoomView.fromSnapshot(snapshot({ settings: on, introduction: introduction(), ...more }));

describe('introductions in the read model', () => {
  it('are off in a room whose settings do not name them, and such a room has no questions (IKI-57-R1)', () => {
    const room = RoomView.fromSnapshot(snapshot());
    expect(defaultSettings.introductions).toBeUndefined();
    expect(room.introductionsOn).toBe(false);
    expect(room.introductionQuestions).toEqual([]);
    expect(room.answeredBy('p1')).toBe(0);
    expect(room.myIntroductionAnswer('bio-1')).toBe('');
    expect(room.introductionOf('p1')).toEqual([]);
  });

  it('give the room’s questions in the order the server sent them (IKI-57-R3)', () => {
    expect(view().introductionsOn).toBe(true);
    expect(view().introductionQuestions.map((q) => q.questionId)).toEqual(['bio-1', 'bio-2', 'people-1']);
  });

  it('take the questions and every player’s count from IntroductionChanged, and keep the viewer’s own answers (IKI-57-R8)', () => {
    const before = view({ introduction: introduction({ questions: [], myAnswers: [{ playerId: 'p0', questionId: 'bio-1', text: 'I teach maths' }] }) });
    const after = before.apply({ type: 'IntroductionChanged', version: 2, questions, answered: [{ playerId: 'p1', answered: 2 }, { playerId: 'p2', answered: 0 }] })!;
    expect(after.introductionQuestions).toHaveLength(3);
    expect([after.answeredBy('p1'), after.answeredBy('p2'), after.answeredBy('p3')]).toEqual([2, 0, 0]);
    expect(after.myIntroductionAnswer('bio-1')).toBe('I teach maths');
    // A room that had no introductions before the event has them after it.
    const fresh = RoomView.fromSnapshot(snapshot({ settings: on })).apply({ type: 'IntroductionChanged', version: 2, questions, answered: [] })!;
    expect(fresh.introductionQuestions).toHaveLength(3);
  });

  it('give what a subject answered, with each question, in the order of the questions (IKI-57-R11, IKI-57-R12)', () => {
    const writing = view({ phase: 'Writing', mySlots: [slot('s1', 'p1', 'love'), slot('s2', 'p2', 'good')] });
    const shown = writing.apply({
      type: 'IntroductionsShown', version: 2,
      answers: [{ playerId: 'p1', questionId: 'people-1', text: 'A lift to the airport' }, { playerId: 'p1', questionId: 'bio-1', text: 'Nursing' }],
    })!;
    expect(shown.introductionOf('p1')).toEqual([
      { question: questions[0], text: 'Nursing' },
      { question: questions[2], text: 'A lift to the airport' },
    ]);
    expect(shown.introductionOf('p2')).toEqual([]);
  });

  it('put the viewer’s own answer and count in the view, cleaned as the server cleans it, and take an empty one back (IKI-57-R7)', () => {
    const one = view().withIntroductionAnswer('bio-1', '  I   teach maths ');
    expect(one.myIntroductionAnswer('bio-1')).toBe('I teach maths');
    expect(one.answeredBy('p0')).toBe(1);
    const two = one.withIntroductionAnswer('bio-2', 'Dens').withIntroductionAnswer('bio-1', 'I teach physics');
    expect([two.myIntroductionAnswer('bio-1'), two.answeredBy('p0')]).toEqual(['I teach physics', 2]);
    const back = two.withIntroductionAnswer('bio-2', '   ');
    expect([back.myIntroductionAnswer('bio-2'), back.answeredBy('p0')]).toEqual(['', 1]);
    // The view it was made from is unchanged.
    expect(one.answeredBy('p0')).toBe(1);
  });

  it('see a refusal coming: outside the lobby, with introductions off, too long, or a question the room does not ask (IKI-57-R6, IKI-57-R9, IKI-57-R10)', () => {
    expect(view().checkIntroductionAnswer('bio-1', 'x'.repeat(120))).toBeNull();
    expect(view().checkIntroductionAnswer('bio-1', '')).toBeNull();
    expect(view().checkIntroductionAnswer('bio-1', 'x'.repeat(121))).toBe('TextInvalid');
    expect(view().checkIntroductionAnswer('bio-8', 'Hello')).toBe('TextInvalid');
    expect(view({ settings: { ...defaultSettings } }).checkIntroductionAnswer('bio-1', 'Hello')).toBe('IntroductionsOff');
    expect(view({ phase: 'Writing' }).checkIntroductionAnswer('bio-1', 'Hello')).toBe('WrongPhase');
  });

  it('follow the setting when the host turns it off, and keep the questions and the viewer’s answers (IKI-57-R18)', () => {
    const answered = view().withIntroductionAnswer('bio-1', 'I teach maths');
    const off = answered.apply({ type: 'SettingsChanged', version: 2, settings: { ...defaultSettings, introductions: false } })!;
    expect(off.introductionsOn).toBe(false);
    expect(off.myIntroductionAnswer('bio-1')).toBe('I teach maths');
    expect(off.introductionQuestions).toHaveLength(3);
  });

  it('forget what the others answered when the room goes back to the lobby, and keep the viewer’s own (IKI-57-R18)', () => {
    const scores = view({
      phase: 'Scores',
      introduction: introduction({ myAnswers: [{ playerId: 'p0', questionId: 'bio-1', text: 'Mine' }], subjectAnswers: [{ playerId: 'p1', questionId: 'bio-1', text: 'Theirs' }] }),
    });
    expect(scores.introductionOf('p1')).toHaveLength(1);
    const lobby = scores.apply({ type: 'PhaseChanged', version: 2, phase: 'Lobby', deadline: null })!;
    expect(lobby.introductionOf('p1')).toEqual([]);
    expect(lobby.myIntroductionAnswer('bio-1')).toBe('Mine');
  });

  it('are among the events the hub is listened to for (IKI-16-R2)', () => {
    expect(roomEventTypes).toContain('IntroductionChanged');
    expect(roomEventTypes).toContain('IntroductionsShown');
  });
});
