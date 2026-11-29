// The numbers the directions state (IKI-61-R6). They are read from the standard rule set and from the solo game's
// own values, so that the words of the directions hold no number of their own: when a rule changes, the directions
// change with it. The page is not in a room, so it reads the standard rule set; a room on another rule set shows
// its own numbers in its lobby (IKI-50-R8).
import { introductionQuestionCount, voteCategories } from '@/domain/match/contract';
import { roomCodeLength } from '@/domain/match/joining';
import { defaultSettingsOf, type RuleValues } from '@/domain/match/ruleValues';
import { standardRules } from '@/domain/match/standardRules';
import { allocationFor } from '@/domain/match/variant';
import { gameModes } from '@/domain/reflection/deckBuilder';
import { finalCutLimit, friendRoundQuestions } from '@/domain/reflection/soloGame';
import { CardText } from '@/domain/shared/cardText';
import { circles } from '@/domain/shared/circle';

export interface HowToNumbers {
  solo: {
    quick: { cards: number; prompts: number };
    full: { cards: number; prompts: number };
    /** The most characters a card can hold. */
    cardText: number;
    /** How many questions a friend is asked in a friend round. */
    friendQuestions: number;
    /** How many cards may stay in all four circles after the final cut. */
    centre: number;
  };
  match: {
    codeLength: number;
    cardText: number;
    writingMinutes: number;
    buildingMinutes: number;
    votingSeconds: number;
    /** The share of their hand a player may choose, in percent. */
    share: number;
    perCircle: number;
    perVote: number;
    /** What a card in every circle, with one vote of each kind, scores for its writer. */
    example: { circles: number; votes: number; fromCircles: number; fromVotes: number; total: number };
    /** How many questions a room's introductions ask. */
    questions: number;
    /** The game for two, or null where the rule set has none. */
    duo: { cards: number; perCircle: number } | null;
    /** The Standard variant: its numbers of players, and what each player writes for each of them. */
    standard: { from: number; to: number; rows: { players: number; perOther: number; inAll: number }[] } | null;
    large: {
      from: number; to: number; perSubject: number; subjects: number; inAll: number; votes: number;
      secondsPerBoard: number; capMinutes: number; revealSeconds: number;
    } | null;
  };
}

export function howToNumbers(rules: RuleValues = standardRules): HowToNumbers {
  const settings = defaultSettingsOf(rules);
  const standardRows = rules.variants.filter((row) => row.variant === 'Standard');
  const counts = standardRows.flatMap((row) => Array.from({ length: row.to - row.from + 1 }, (_, index) => row.from + index));
  const duo = rules.variants.find((row) => row.variant === 'Duo');
  const large = rules.variants.find((row) => row.variant === 'LargeGroup');
  const fromCircles = circles.length * rules.points.perCircle;
  const fromVotes = voteCategories.length * rules.points.perVote;
  return {
    solo: {
      quick: { cards: gameModes.quick.deckCards, prompts: gameModes.quick.prompts },
      full: { cards: gameModes.full.deckCards, prompts: gameModes.full.prompts },
      cardText: CardText.maxLength, friendQuestions: friendRoundQuestions, centre: finalCutLimit,
    },
    match: {
      codeLength: roomCodeLength, cardText: CardText.maxLength,
      writingMinutes: settings.writingMinutes, buildingMinutes: settings.buildingMinutes, votingSeconds: settings.votingSeconds, share: settings.choicePercent,
      perCircle: rules.points.perCircle, perVote: rules.points.perVote,
      example: { circles: circles.length, votes: voteCategories.length, fromCircles, fromVotes, total: fromCircles + fromVotes },
      questions: introductionQuestionCount,
      duo: duo ? { cards: duo.slotsPerSubject, perCircle: Math.floor(duo.slotsPerSubject / circles.length) } : null,
      standard: counts.length === 0 ? null : {
        from: Math.min(...counts), to: Math.max(...counts),
        rows: counts.map((players) => {
          const allocation = allocationFor(players, rules)!;
          return { players, perOther: allocation.perSubject, inAll: allocation.cardsEach };
        }),
      },
      large: large ? {
        from: large.from, to: large.to, perSubject: large.slotsPerSubject, subjects: large.authorsPerSubject,
        inAll: large.slotsPerSubject * large.authorsPerSubject, votes: large.votesPerCategory,
        secondsPerBoard: rules.timers.gallerySecondsPerBoard, capMinutes: Math.floor(rules.timers.gallerySecondsCap / 60),
        revealSeconds: rules.timers.revealSecondsPerBoard,
      } : null,
    },
  };
}
