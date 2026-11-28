// Requirements: IKI-40-R13, IKI-40-R14, IKI-40-R16
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CommandResult } from '@/domain/match/contract';
import type { MatchGateway } from '@/domain/match/matchGateway';
import { seeded } from '@/domain/reflection/testSupport';
import { sampleRooms } from '../queries/sampleRooms';
import { providePorts } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { castVote } from './castVote';
import { pauseReveal } from './pauseReveal';

let sent: unknown[][];
let answer: CommandResult;

beforeEach(() => {
  setActivePinia(createPinia());
  sent = [];
  answer = { ok: true };
  const gateway = new Proxy({}, {
    get: (_, name) => {
      if (name === 'onEvent' || name === 'onConnection') return () => () => undefined;
      return async (...args: unknown[]) => { sent.push([name, ...args]); return answer; };
    },
  }) as MatchGateway;
  providePorts({ soloGames: { load: () => null, save: () => undefined, remove: () => undefined }, random: seeded(1), match: gateway });
});

describe('a vote in the gallery of a large group', () => {
  it('names the board the card is on (IKI-40-R14)', async () => {
    useRoomStore().replace(sampleRooms.galleryVoting());

    expect(await castVote('accurate', 'c21')).toBeNull();

    expect(sent).toEqual([['castVote', 'p2', 'accurate', 'c21']]);
  });

  it('leaves the gallery as it is: the server sends it again, since a fourth vote moves the earliest (IKI-40-R13)', async () => {
    const before = sampleRooms.galleryVoting();
    useRoomStore().replace(before);

    await castVote('funniest', 'c21');

    expect(useRoomStore().room!.gallery).toEqual(before.gallery);
  });

  it('is not sent for a card the player wrote (IKI-40-R14)', async () => {
    useRoomStore().replace(sampleRooms.galleryVoting());

    expect(await castVote('funniest', 'c12')).toBe('OwnCardVote');

    expect(sent).toEqual([]);
  });
});

describe('pausing the reveal', () => {
  it('asks the server to pause it, or to carry on (IKI-40-R16)', async () => {
    useRoomStore().replace(sampleRooms.revealLarge());

    expect(await pauseReveal(true)).toBeNull();
    expect(await pauseReveal(false)).toBeNull();

    expect(sent).toEqual([['setRevealPaused', true], ['setRevealPaused', false]]);
  });

  it('keeps the server’s refusal for the screen', async () => {
    useRoomStore().replace(sampleRooms.revealAuthors());
    answer = { ok: false, errorCode: 'WrongPhase', message: '' };

    expect(await pauseReveal(true)).toBe('WrongPhase');
    expect(useRoomStore().error?.errorCode).toBe('WrongPhase');
  });
});
