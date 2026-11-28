// The kinds of card of the solo game that have a shape of their own (IKI-53-R23): a ready-made deck card, a
// prompt card whose answer becomes a card, a card the player writes, a card from the friend round, a duel
// between two deck cards, and a discarded card back for a second look.
export const cardKinds = ['deck', 'prompt', 'own', 'friend', 'duel', 'look'] as const;
export type CardKind = (typeof cardKinds)[number];

/** The shape that says who wrote a kept card: the player, a friend, or nobody, for a card from the deck (IKI-53-R24). */
export function kindOfTag(tag: 'yours' | 'friend' | null): CardKind {
  if (tag === 'friend') return 'friend';
  return tag === 'yours' ? 'own' : 'deck';
}
