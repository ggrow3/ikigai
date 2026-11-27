// What the player count means for a match (IKI-19 allocation table, IKI-40 variant table). The client only shows
// this in the lobby (IKI-18-R8, IKI-40-R2); the server is what applies it.

export type Variant = 'Duo' | 'Standard' | 'LargeGroup';

export interface Allocation {
  variant: Variant;
  /** How many cards each author writes about each subject they are given. */
  perSubject: number;
  /** How many cards each author writes, and how many each subject can receive. */
  cardsEach: number;
}

export const minPlayers = 2;
export const maxPlayers = 16;

const standardPerSubject: Record<number, number> = { 3: 6, 4: 4, 5: 3, 6: 3, 7: 2, 8: 2 };

/** The allocation for a number of players, or null when a match cannot be played with that many. */
export function allocationFor(players: number): Allocation | null {
  if (!Number.isInteger(players) || players < minPlayers || players > maxPlayers) return null;
  if (players === 2) return { variant: 'Duo', perSubject: 8, cardsEach: 8 };
  if (players >= 9) return { variant: 'LargeGroup', perSubject: 3, cardsEach: 12 };
  const perSubject = standardPerSubject[players]!;
  return { variant: 'Standard', perSubject, cardsEach: perSubject * (players - 1) };
}
