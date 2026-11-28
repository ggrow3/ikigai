// The rule values of a room (IKI-50-R8): the game's numbers as the server sends them in the snapshot. The client
// shows limits and counts from these. It decides nothing with them: the server is what applies the rules.
import type { Variant } from './variant';

/** What a setting starts at, and the range a host may set it within. */
export interface Limits {
  default: number;
  min: number;
  max: number;
}

/** One row of the variant table: what a match is like for a number of players, or for a run of them. */
export interface PlayerRow {
  from: number;
  to: number;
  variant: Variant;
  /** How many cards each author writes about each subject they are given. */
  slotsPerSubject: number;
  /** How many players write about each subject. */
  authorsPerSubject: number;
  /** How many votes of each kind a player has: on each board, or in a large group over all boards. */
  votesPerCategory: number;
}

export interface RuleValues {
  id: string;
  version: number;
  name: string;
  variants: PlayerRow[];
  points: { perCircle: number; perVote: number };
  timers: {
    writingSeconds: Limits;
    buildingSeconds: Limits;
    votingSeconds: Limits;
    gallerySecondsPerBoard: number;
    gallerySecondsCap: number;
    revealSecondsPerBoard: number;
  };
  choice: { percent: Limits; wholeHandBelow: number };
  showAuthors: boolean;
}

export interface Range {
  min: number;
  max: number;
}

/** The ranges of the settings a host can change, in the units the lobby shows them in. */
export interface SettingsLimits {
  writingMinutes: Range;
  buildingMinutes: Range;
  votingSeconds: Range;
  choicePercent: Range;
}

/** The row for a number of players, or null when a match cannot be played with that many. */
export function rowFor(rules: RuleValues, players: number): PlayerRow | null {
  if (!Number.isInteger(players)) return null;
  return rules.variants.find((row) => players >= row.from && players <= row.to) ?? null;
}

/** The fewest players a match can start with. */
export function fewestPlayers(rules: RuleValues): number {
  return Math.min(...rules.variants.map((row) => row.from));
}

/** The most players a match can start with. */
export function mostPlayers(rules: RuleValues): number {
  return Math.max(...rules.variants.map((row) => row.to));
}

/** Whole minutes within a range given in seconds. */
const minutes = (limits: Limits): Range => Object.freeze({ min: Math.ceil(limits.min / 60), max: Math.floor(limits.max / 60) });

export function settingsLimitsOf(rules: RuleValues): SettingsLimits {
  return Object.freeze({
    writingMinutes: minutes(rules.timers.writingSeconds),
    buildingMinutes: minutes(rules.timers.buildingSeconds),
    votingSeconds: Object.freeze({ min: rules.timers.votingSeconds.min, max: rules.timers.votingSeconds.max }),
    choicePercent: Object.freeze({ min: rules.choice.percent.min, max: rules.choice.percent.max }),
  });
}

/** The settings of a room nobody has changed. */
export function defaultSettingsOf(rules: RuleValues) {
  return {
    writingMinutes: Math.floor(rules.timers.writingSeconds.default / 60),
    buildingMinutes: Math.floor(rules.timers.buildingSeconds.default / 60),
    votingSeconds: rules.timers.votingSeconds.default,
    choicePercent: rules.choice.percent.default,
    showAuthors: rules.showAuthors,
  };
}
