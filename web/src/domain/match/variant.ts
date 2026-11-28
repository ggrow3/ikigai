// What the player count means for a match (IKI-19 allocation table, IKI-40 variant table). The client only shows
// this in the lobby (IKI-18-R8, IKI-40-R2); the server is what applies it. The numbers come from the rule values
// given: a room's own, sent in its snapshot, or the standard rule set where there is no server (IKI-50-R8).
import { fewestPlayers, mostPlayers, rowFor, type RuleValues } from './ruleValues';
import { standardRules } from './standardRules';

export type Variant = 'Duo' | 'Standard' | 'LargeGroup';

export interface Allocation {
  variant: Variant;
  /** How many cards each author writes about each subject they are given. */
  perSubject: number;
  /** How many cards each author writes, and how many each subject can receive. */
  cardsEach: number;
}

/** The fewest and the most players of the standard rule set. */
export const minPlayers = fewestPlayers(standardRules);
export const maxPlayers = mostPlayers(standardRules);

/** The allocation for a number of players, or null when a match cannot be played with that many. */
export function allocationFor(players: number, rules: RuleValues = standardRules): Allocation | null {
  const row = rowFor(rules, players);
  return row && { variant: row.variant, perSubject: row.slotsPerSubject, cardsEach: row.slotsPerSubject * row.authorsPerSubject };
}
