# IKI-59: Sweep — a solo game of hidden cards and doubts

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | Withdrawn |
| Priority | Medium |
| Story points | 8 |
| Labels | solo, game-design |
| Component | Web client (Vue), API |
| Depends on | IKI-2, IKI-3, IKI-4, IKI-9, IKI-11, IKI-12 |

## Summary

**Withdrawn on 2026-11-28.** Sweep was built, played and removed the same day: it was not fun. This ticket is kept as the record of what was tried. Nothing below is built or to be built.

A fourth solo game, played like Minesweeper. Twenty tiles lie face down in a grid. Seventeen hide a deck card and three hide a doubt. Turning a card lets the player sort it and then shows how many doubts touch that tile. Turning a doubt costs the player the card they kept last, and the third doubt ends the game.

## User story

As a player on my own, I want some risk in every card I turn, so that the game is tense and I can do better next time.

## Requirements (EARS)

Starting:

- **IKI-59-R1** (Ubiquitous) The start screen shall offer a Sweep game beside the other solo games, with the words "17 cards · 3 doubts".
- **IKI-59-R2** (Event-driven) When the player chooses Sweep, the game shall discard any saved game and lay 20 tiles face down in a grid of 5 columns and 4 rows.
- **IKI-59-R3** (Event-driven) When the player turns the first tile of a Sweep game, the game shall place 3 doubts at random on tiles other than that one and a different deck card, drawn at random, on each of the other 17 tiles.

Turning a tile:

- **IKI-59-R4** (Event-driven) When the player turns a tile that hides a card, the game shall put the card on the table to be kept in circles or discarded as IKI-4 describes.
- **IKI-59-R5** (Event-driven) When the player keeps or discards the card on the table, the game shall show on its tile the number of doubts among the tiles that touch it, by a side or by a corner, and save the game.
- **IKI-59-R6** (State-driven) While a card is on the table, the game shall let no other tile be turned.
- **IKI-59-R7** (Event-driven) When the player turns a tile that hides a doubt, the game shall show the doubt on the tile, remove the card kept last from the kept cards, say which card was lost, and save the game.
- **IKI-59-R8** (Unwanted behaviour) If a doubt is turned while no card is kept, then the game shall remove no card and say that nothing was lost.

Flags:

- **IKI-59-R9** (Event-driven) When the player flags a face-down tile, the game shall mark it as a suspected doubt, and when the player flags it again the game shall remove the mark.
- **IKI-59-R10** (Unwanted behaviour) If the player turns a flagged tile, then the game shall leave it face down and say "Take the flag off first."
- **IKI-59-R11** (Ubiquitous) The game shall show how many doubts are still face down, how many tiles are flagged and how many cards are kept.

Ending:

- **IKI-59-R12** (Event-driven) When the third doubt is turned, the game shall end the game as lost and turn every tile face up.
- **IKI-59-R13** (Event-driven) When every tile that hides a card has been turned and its card kept or discarded, the game shall end the game as won, and shall call it a "Clean sweep" where no doubt was turned.
- **IKI-59-R14** (Event-driven) When a Sweep game ends, the game shall say how many doubts were turned, and shall offer "See my ikigai", which shows the results of IKI-9 and IKI-10 for the cards kept, and "Play Sweep again".
- **IKI-59-R15** (Event-driven) When a Sweep game is won with fewer doubts turned than the best kept in the browser, or none is kept, the game shall keep that number in the browser as the best.
- **IKI-59-R16** (State-driven) While a best number of doubts is kept in the browser, the start screen shall show it under Sweep, as "Best: clean sweep" for none and "Best: N doubts turned" otherwise.

What Sweep leaves out:

- **IKI-59-R17** (Ubiquitous) A Sweep game shall offer no own card, no friend round, no duel, no second look, no final cut and no Undo.

Using it:

- **IKI-59-R18** (Ubiquitous) Each tile shall be a button whose name gives its row, its column and its state: face down, flagged, a doubt, or turned with the number of doubts that touch it.
- **IKI-59-R19** (Event-driven) When a tile has the focus and the player presses an arrow key, the game shall move the focus to the next tile in that direction, and when the player presses F the game shall flag the tile or remove its flag.

## Diagram

```mermaid
flowchart TD
  A([Sweep chosen]) --> B["20 tiles face down, 5 by 4"]
  B --> C{Turn a tile, or flag one}
  C -- "First tile" --> P["Place 3 doubts elsewhere and 17 deck cards"]
  P --> T
  C -- "Flag" --> C
  C -- "Hides a card" --> T["Card on the table: keep in circles or discard"]
  T --> N["Tile shows the number of doubts that touch it"]
  N --> W{Every card turned?}
  W -- yes --> O(["Won. Clean sweep if no doubt was turned"])
  W -- no --> C
  C -- "Hides a doubt" --> D["The card kept last is lost"]
  D --> L{Third doubt?}
  L -- yes --> X(["Lost: every tile is turned face up"])
  L -- no --> C
  O --> R["See my ikigai, or play Sweep again"]
  X --> R
```

## Acceptance criteria

- Given the start screen, then it offers Sweep with the words "17 cards · 3 doubts" (IKI-59-R1).
- Given Sweep is chosen, then 20 face-down tiles are shown in 4 rows of 5 (IKI-59-R2).
- Given 1,000 new games with a seeded random source, then the first tile turned is never a doubt, and every game has exactly 3 doubts and 17 different deck cards (IKI-59-R3).
- Given a card tile in a corner with one doubt beside it and one at its corner, when its card is kept, then the tile shows 2; given a card tile that touches no doubt, then it shows 0 (IKI-59-R5).
- Given a card on the table, when another tile is chosen, then that tile stays face down (IKI-59-R6).
- Given cards A then B were kept, when a doubt is turned, then B is no longer kept, A is, and the game says B was lost (IKI-59-R7).
- Given no card is kept, when a doubt is turned, then the game says nothing was lost and 2 doubts are still face down (IKI-59-R8, IKI-59-R11).
- Given a flagged tile, when it is chosen, then it stays face down and "Take the flag off first." is shown; when its flag is taken off and it is chosen, then it turns (IKI-59-R9, IKI-59-R10).
- Given two doubts turned, when the third is turned, then the game is lost and all 20 tiles are face up (IKI-59-R12).
- Given all 17 cards turned and decided and no doubt turned, then the game is won as a "Clean sweep"; given one doubt was turned on the way, then it is won and says "1 doubt turned" (IKI-59-R13, IKI-59-R14).
- Given a game that ended with 9 kept cards, when "See my ikigai" is chosen, then the results show those 9 cards in their regions (IKI-59-R14).
- Given a best of 2 doubts turned, when a game is won with 1, then the start screen reads "Best: 1 doubt turned"; when the next is lost, it still reads that (IKI-59-R15, IKI-59-R16).
- Given a Sweep game, then "Write your own card", "Friend round" and "Undo last card" are not offered (IKI-59-R17).
- Given the tile in row 2, column 3 is face down, then its button is named "Row 2, column 3, face down"; once flagged, "Row 2, column 3, flagged" (IKI-59-R18).
- Given the focus on row 1, column 1, when Right is pressed and then Down, then the focus is on row 2, column 2; when F is pressed, then that tile is flagged (IKI-59-R19).
- Given a Sweep game in progress, when the page is reloaded and Continue is chosen, then the tiles, the numbers, the flags, the kept cards and the doubts turned are as they were (IKI-59-R5, IKI-59-R7, IKI-11).

## Notes and open questions

- Decided on 2026-11-28, with IKI-58. Sweep adds risk and deduction. Its luck has nothing to do with the words on the cards, so it says less about the player than Patience does. That is the price of the tension.
- The numbers 20, 5, 4, 17 and 3 are solo numbers, written here as the numbers of IKI-2 are. They are first guesses. Open question: is 3 doubts in 20 tiles the right risk? Minesweeper's beginner board has about 1 mine in 8 tiles, which would be 2 or 3 here.
- A tile's number is shown only once its card is kept or discarded, so the number is the reward for deciding. A turned doubt shows no number.
- Unlike Minesweeper, a tile that shows 0 does not open the tiles around it: each card must still be read and sorted by the player.
- The doubts are placed after the first tile is turned, so that no game is lost on the first move. The cards are drawn then too.
- A doubt takes the card kept last, whichever it is. Open question: should the player choose which card to lose, or lose one at random?
- A lost game still has results: the cards that are still kept. A game lost with no card kept shows the empty state of IKI-10.
- There is no Undo, because a turned tile has shown what it hides.
- These rules belong to the SoloGame aggregate in the client's Reflection context (IKI-34-R16). The saved game (IKI-11) gains the mode `sweep`, where the doubts are, and which tiles are turned or flagged; the client and the API clean them as they clean the rest, and both are held to cases in `shared/rule-cases.json`. A saved game holds where the doubts are, so a player who reads their own saved file can see them. The game does not guard against that.
- The best is kept in the browser only, as the last result of IKI-56 is.
- A number and a doubt are told apart by words and shape, not by colour alone (IKI-12-R4). The card on the table carries the deck shape (IKI-53-R23). The grid stays 5 tiles wide on a phone and does not scroll sideways (IKI-53-R22).
- Themes, rare cards and the card of the day (IKI-55) are not dealt into a Sweep game.
- Sweep was delivery slice 12 of IKI-51. Its code, its tests and its shared cases were removed on 2026-11-28, when it was played and found not to be fun. The game then offered Quick, Full and Patience; Patience was withdrawn later the same day (IKI-58). A saved game with the mode `sweep` is no longer a saved game: the client and the API refuse it, and the player starts afresh.
- Why it may not have been fun, for whoever looks at this again: its luck has nothing to do with the words on the cards, a grid of 20 tiles is too small for the numbers to tell much, and each tile still asks for a card to be read and sorted, which slows the sweeping down.
- What was built on 2026-11-28, before it was removed. Choices made where this ticket leaves room:
  - A game of Sweep is a SoloGame with the mode `sweep`, so saving, Continue, export, import and the results work as for any solo game. Its deck is empty until the first tile is turned, and then holds the 17 cards, which lie on the tiles with no doubt, row by row.
  - The saved game gains three lists of tiles: `doubts`, `hit` (the doubts turned) and `flags`. It also uses the marks of IKI-58: `at` on a history entry is the card that was kept or discarded, and `table` is the card on the table. The client and the API refuse a game of Sweep whose deck is neither empty nor 17 deck cards with 3 doubts, and leave the three lists out of any other game.
  - With a mouse or a finger there is no F key. A switch under the grid, "Flag tiles", makes a press on a tile flag it instead of turning it.
  - A tile is too small for a card's words. When the game is lost, each tile that was never turned shows the deck shape, its name says its card, and the cards are listed under the grid by row and column (IKI-59-R12).
  - A card that a doubt takes leaves its tile turned, with its number.
  - What a doubt took is said until the next move. It is not saved, so it is not said again after a reload.
  - The card on the table is saved too, so a reload comes back to it.
  - Not built: an entry for the Sweep grid in the gallery (IKI-51-R10), for the reason given in IKI-58.
