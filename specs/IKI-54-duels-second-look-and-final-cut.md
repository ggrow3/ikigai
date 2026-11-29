# IKI-54: Stakes while sorting — duels, a second look and the final cut

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | solo |
| Component | Web client (Vue) |
| Depends on | IKI-3, IKI-4, IKI-6, IKI-8 |

## Summary

Three moments in the solo game make the player choose between cards instead of judging each card alone: a duel between two deck cards, a second look at one discarded card, and a final cut that leaves at most 3 cards in the centre.

## User story

As a player, I want some choices to cost me something, so that sorting the cards is a game and the result says more about me.

## Requirements (EARS)

Duels:

- **IKI-54-R1** (Event-driven) When a new deck is built, the game shall mark 2 pairs of neighbouring deck cards in a Quick game, or 4 pairs in a Full game, as duels, chosen at random with no card in two pairs.
- **IKI-54-R2** (Unwanted behaviour) If the deck has fewer pairs of neighbouring deck cards than the mode asks for, then the game shall mark as many pairs as there are.
- **IKI-54-R3** (State-driven) While a duel is on the table, the game shall show both cards side by side under the words "Which one is more you?", with no circle toggles and no Discard.
- **IKI-54-R4** (Event-driven) When the player chooses one card of a duel, the game shall discard the other card and put the chosen card on the table to be sorted as IKI-4 describes.
- **IKI-54-R5** (Ubiquitous) The game shall count a duel as two cards in "Card n of total" and in the progress bar.
- **IKI-54-R6** (Event-driven) When the player undoes the choice of a duel, the game shall put both cards back on the table as a duel.

A second look:

- **IKI-54-R7** (Event-driven) When the last card of the deck has been kept, discarded or skipped and at least one deck card was discarded, the game shall put one discarded deck card, chosen at random, back on the table under the words "A second look. Are you sure?", before the "Deck finished" panel.
- **IKI-54-R8** (Event-driven) When the player keeps or discards the second-look card, the game shall add the decision to the history and show the "Deck finished" panel.
- **IKI-54-R9** (Ubiquitous) The game shall offer the second look at most once in a game.

The final cut:

- **IKI-54-R10** (Event-driven) When the player asks for the results with more than 3 cards in all four circles, the game shall show the final cut before the results.
- **IKI-54-R11** (State-driven) While the final cut is shown, the game shall list every card that is in all four circles, each with a "Stays" toggle and, for a card that does not stay, a choice of the one circle it fits least.
- **IKI-54-R12** (State-driven) While the number of cards marked to stay is not 3, or a card that does not stay has no circle chosen, the game shall disable "See my ikigai" and say what is missing.
- **IKI-54-R13** (Event-driven) When the player confirms the final cut, the game shall remove the chosen circle from each card that does not stay, save the game and show the results.

## Diagram

```mermaid
flowchart TD
  A([Card dealt]) --> B{Marked as a duel?}
  B -- no --> S["Sort the card (IKI-4)"]
  B -- yes --> D["Show both cards: Which one is more you?"]
  D --> E["Chosen card goes to sorting, the other is discarded"]
  E --> S
  S --> L{Last card of the deck?}
  L -- no --> A
  L -- yes --> M{Any deck card discarded, and no second look yet?}
  M -- yes --> N["A second look: one discarded card returns"]
  N --> F["Deck finished panel"]
  M -- no --> F
  F --> R{More than 3 cards in all four circles?}
  R -- yes --> C["Final cut: 3 stay, each other card loses one circle"]
  C --> Z([Results])
  R -- no --> Z
```

## Acceptance criteria

- Given a new Quick game, then exactly 2 duels are marked, each of two neighbouring deck cards, and no prompt is in a duel; given a new Full game, then 4 (IKI-54-R1).
- Given a deck built so that it has only 1 pair of neighbouring deck cards, then 1 duel is marked and the game starts (IKI-54-R2).
- Given a duel on the table, then two cards are shown, and no circle toggle and no Discard button exist (IKI-54-R3).
- Given a duel of cards A and B at "Card 5 of 20", when B is chosen and then kept, then A is not among the kept cards and the header reads "Card 7 of 20" (IKI-54-R4, IKI-54-R5).
- Given B was chosen and kept, when Undo is pressed twice, then the duel of A and B is on the table again (IKI-54-R6).
- Given a Quick game with 4 discarded deck cards, when card 20 is decided, then one of those 4 is shown under "A second look. Are you sure?" and the "Deck finished" panel is not yet shown (IKI-54-R7).
- Given a card lost in a duel and no other discard, then that card is the second-look card (IKI-54-R7).
- Given a game with no discarded deck card, when the last card is decided, then the "Deck finished" panel is shown at once (IKI-54-R7).
- Given the second-look card was kept, when Undo is pressed and a card is then decided again, then no other second-look card is offered (IKI-54-R8, IKI-54-R9).
- Given 5 cards in all four circles, when the player asks for the results, then the final cut lists those 5 and "See my ikigai" is disabled (IKI-54-R10, IKI-54-R11, IKI-54-R12).
- Given 3 cards are marked to stay and the other 2 have "paid" and "needs" chosen, when the cut is confirmed, then the results show 3 Ikigai cards and the other 2 under "One circle away" (IKI-54-R13).
- Given 3 cards in all four circles, when the player asks for the results, then the results are shown with no final cut (IKI-54-R10).

## Notes and open questions

- Decided on 2026-11-28, with IKI-55 and IKI-56, to make the solo game more entertaining. Nothing here is in the prototype `index.html`.
- These rules belong to the SoloGame aggregate in the client's Reflection context (IKI-34-R16). The numbers 2, 4 and 3 are solo numbers, written here as the numbers of IKI-2 are; the rule set of IKI-50 holds the numbers of a match only.
- A card lost in a duel counts as discarded. It is not kept, and it may come back as the second-look card.
- The chosen card of a duel may still be discarded when it is sorted. Open question: should Discard be off for it, so that a duel always ends with a kept card?
- A duel is an entry in the history (IKI-6-R1), and so is the second-look decision. Undoing the second-look decision puts the same card back.
- The second look is not offered when the player finishes early (IKI-6-R4). It is offered if the player later goes back and reaches the end of the deck.
- The final cut applies each time the results are asked for, so cards kept after "Back to the cards", or in the friend round (IKI-7), can bring it back.
- The final cut is not in the undo history. Open question: should the player be able to take a cut back?
- The saved game (IKI-11) gains the duel marks on deck items and a note that the second look has been used. A saved game without them is still valid and plays with no duel.
- Keyboard and screen-reader use follow IKI-12: the two cards of a duel are buttons with the card text as their name.
- A voyage (IKI-62) has no duel and no second look. It has its own card that comes back, from the dock, before the last island. The final cut applies to a voyage as to any solo game: it comes after the arrival and before the results (IKI-62-R23).
- Open question: should the start screen offer a calm game with none of the three?
- This is delivery slice 9 of IKI-51.
- The screen never offers Keep or Discard on a duel (IKI-54-R3). The SoloGame aggregate still accepts a plain keep or discard while a duel is marked: it acts on the first card alone and the duel is over. This keeps the tests of IKI-4 that were frozen before duels existed true for a new game.
- The second-look card is chosen with the game's random source when the screen first shows the finished deck, not inside the keep or discard that finished it.
