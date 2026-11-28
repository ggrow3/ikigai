# IKI-3: Deck building and dealing

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-2 |

## Summary

A new game shuffles a deck that mixes ready-made cards with question (prompt) cards, and deals one card at a time with visible progress.

## User story

As a player, I want a fresh, varied set of cards each game, so that every game prompts different thoughts.

## Requirements (EARS)

- **IKI-3-R1** (Ubiquitous) The game shall hold a pool of 45 ready-made deck cards, 16 prompt cards (4 per circle) and 6 friend prompts.
- **IKI-3-R2** (Event-driven) When a new game starts, the game shall draw the mode's number of deck cards at random without repeats from the pool.
- **IKI-3-R3** (Event-driven) When a new game starts, the game shall draw prompt cards evenly across the four circles, and fill any remainder from randomly chosen circles that still have unused prompts.
- **IKI-3-R4** (Event-driven) When the deck and prompt cards are drawn, the game shall shuffle them together into one deck order that is fixed for the rest of that game.
- **IKI-3-R5** (State-driven) While a card is on the table, the game shall show "Card n of total", a progress bar, and the number of kept cards in each circle.
- **IKI-3-R6** (Event-driven) When the last card has been kept, discarded or skipped, the game shall show a "Deck finished" panel with the number of cards kept and a button to see results.

## Diagram

```mermaid
flowchart TD
  A(["New game: mode"]) --> B["Shuffle pool of 45 deck cards"]
  B --> C["Take 16 (Quick) or 37 (Full)"]
  A --> D["Shuffle each circle's 4 prompts"]
  D --> E["Take 1 per circle (Quick) or 2 per circle (Full)"]
  E --> F{Prompts still needed?}
  F -- "yes (never, with 4 or 8 prompts)" --> G["Take from a random circle with prompts left"]
  G --> F
  F -- no --> H["Shuffle deck cards and prompts together"]
  C --> H
  H --> I["Deal card at position 0"]
```

## Acceptance criteria

- Given a Quick game, then the deck has 20 items of which 4 are prompts, one for each circle (IKI-3-R2, IKI-3-R3).
- Given a Full game, then the deck has 45 items of which 8 are prompts, two for each circle (IKI-3-R3).
- Given a game in progress, when the page is reloaded and continued, then the remaining cards come in the same order (IKI-3-R4).
- Given 3 kept cards that include the love circle, then the Love chip reads "Love 3" (IKI-3-R5).
- Given card 20 of 20 is discarded, then "All 20 cards dealt" and the Deck finished panel are shown (IKI-3-R6).

## Notes and open questions

- Card wording is original to this project.
- With the numbers of IKI-2-R2, 4 and 8 prompts, the draw of IKI-3-R3 is even and leaves no remainder. The remainder rule stays for a count that does not divide by 4.
- IKI-55 adds pools beside those of IKI-3-R1: three themes, rare cards and daily prompts. In a themed game "the pool" of IKI-3-R2 and the prompts of IKI-3-R3 are the main pool and the theme's pool together, split as IKI-55-R3 and IKI-55-R4 say. The card of the day goes first, after the shuffle of IKI-3-R4 (IKI-55-R13).
- IKI-54 marks pairs of deck cards as duels when the deck is built, counts a duel as two cards in the progress of IKI-3-R5, and puts a second look before the "Deck finished" panel of IKI-3-R6.
- Out of scope: editing the built-in deck.
