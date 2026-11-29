// Requirements: IKI-61-R5, IKI-61-R6
import { describe, expect, it } from 'vitest';
import type { RuleValues } from '@/domain/match/ruleValues';
import { standardRules } from '@/domain/match/standardRules';
import { howToNumbers } from './howToPlay';

describe('the numbers the directions state', () => {
  const n = howToNumbers();

  it('are the solo game’s own for Solo Discovery (IKI-61-R6)', () => {
    expect(n.solo).toEqual({ quick: { cards: 16, prompts: 4 }, full: { cards: 37, prompts: 8 }, cardText: 80, friendQuestions: 5, centre: 3 });
  });

  it('are those of the standard rule set for a match (IKI-61-R6)', () => {
    expect([n.match.writingMinutes, n.match.buildingMinutes, n.match.votingSeconds, n.match.share]).toEqual([6, 3, 45, 50]);
    expect([n.match.perCircle, n.match.perVote]).toEqual([1, 2]);
    expect(n.match.example).toEqual({ circles: 4, votes: 2, fromCircles: 4, fromVotes: 4, total: 8 });
    expect([n.match.codeLength, n.match.cardText, n.match.questions]).toEqual([5, 80, 6]);
  });

  it('give the cards a player writes for each number of players of the Standard variant (IKI-61-R5)', () => {
    expect(n.match.standard).toEqual({
      from: 3, to: 8,
      rows: [
        { players: 3, perOther: 6, inAll: 12 }, { players: 4, perOther: 4, inAll: 12 }, { players: 5, perOther: 3, inAll: 12 },
        { players: 6, perOther: 3, inAll: 15 }, { players: 7, perOther: 2, inAll: 12 }, { players: 8, perOther: 2, inAll: 14 },
      ],
    });
  });

  it('give the numbers of the Duo and the Large group variants (IKI-61-R6)', () => {
    expect(n.match.duo).toEqual({ cards: 8, perCircle: 2 });
    expect(n.match.large).toEqual({ from: 9, to: 16, perSubject: 3, subjects: 4, inAll: 12, votes: 3, secondsPerBoard: 20, capMinutes: 5, revealSeconds: 15 });
  });

  it('follow another rule set, so that nothing is held in the words (IKI-61-R6)', () => {
    const house: RuleValues = {
      ...standardRules, points: { perCircle: 2, perVote: 3 },
      timers: { ...standardRules.timers, writingSeconds: { default: 300, min: 120, max: 480 }, revealSecondsPerBoard: 8 },
      variants: standardRules.variants.filter((row) => row.variant !== 'Duo'),
    };
    const other = howToNumbers(house);
    expect(other.match.example).toEqual({ circles: 4, votes: 2, fromCircles: 8, fromVotes: 6, total: 14 });
    expect(other.match.writingMinutes).toBe(5);
    expect(other.match.large!.revealSeconds).toBe(8);
    // A rule set with no game for two has no directions for two.
    expect(other.match.duo).toBeNull();
  });
});
