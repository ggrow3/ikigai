# IKI-61: Directions for each way of playing

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | client, help |
| Component | Web client (Vue) |
| Depends on | IKI-26, IKI-30, IKI-38, IKI-40, IKI-50 |

## Summary

A "How to play" page gives the directions for each way of playing as numbered steps: Solo Discovery, a match of two, a match of 3 to 8, a match of 9 to 16, and playing at a table. The numbers in the directions are read from the rules, not typed into the text.

## User story

As someone who has just opened the game, I want to read how each way of playing goes before I start, so that I am not left guessing in the middle of a round.

## Requirements (EARS)

- **IKI-61-R1** (Ubiquitous) The client shall have a "How to play" page at the address `/how-to-play`, with a link to it in the menu and on the home page.
- **IKI-61-R2** (Ubiquitous) The "How to play" page shall give directions as numbered steps for Solo Discovery, for a match of two players, for a match in the Standard variant, and for playing at a table.
- **IKI-61-R3** (Ubiquitous) The "How to play" page shall say how a match in the Large group variant differs from a match in the Standard variant.
- **IKI-61-R4** (Ubiquitous) The "How to play" page shall describe Introductions (IKI-57) and Anti-ikigai (IKI-60) as settings the host can turn on.
- **IKI-61-R5** (Ubiquitous) The "How to play" page shall show, for each number of players of the Standard variant, how many cards a player writes about each other player and how many in all.
- **IKI-61-R6** (Ubiquitous) The client shall take every number of a match that the directions state from the standard rule set, and every number of the solo game from the values the solo game itself uses, and shall hold none of them in the words of the directions.
- **IKI-61-R7** (Ubiquitous) The steps for playing at a table shall be the steps of the printed rules sheet, taken from the same messages (IKI-38-R9).
- **IKI-61-R8** (Ubiquitous) The solo start screen shall link to the part of the "How to play" page about Solo Discovery, and the "Play with friends" screen to the part about a match.
- **IKI-61-R9** (Event-driven) When the "How to play" page is opened at one of its parts, the client shall scroll that part into view.
- **IKI-61-R10** (Ubiquitous) The "How to play" page shall show the printed rules sheet's table of blank cards under the steps for playing at a table.

## Diagram

```mermaid
flowchart LR
  M["Menu: How to play"] --> P["How to play page"]
  H["Home page"] --> P
  S["Solo start screen: How this works"] --> PS["Part: Solo Discovery"]
  F["Play with friends: How this works"] --> PF["Part: Play with friends"]
  P --- PS
  P --- PF
  P --- PT["Part: At a table"]
  R["Standard rule set"] -- "cards, times, points" --> PF
  G["The solo game's own numbers"] --> PS
  X["The printed rules sheet's steps"] --> PT
```

## Acceptance criteria

- Given the menu, when "How to play" is chosen, then the page opens with the heading "How to play"; the home page has a link to it too (IKI-61-R1).
- Given the page, then it has numbered steps under "Solo Discovery", "Two players", "3 to 8 players" and "At a table, with no screens" (IKI-61-R2).
- Given the page, then under "9 to 16 players" it says that a player writes 3 cards about each of 4 players, has 3 votes of each kind for the whole room, and that the boards move on by themselves every 15 seconds (IKI-61-R3, IKI-61-R6).
- Given the page, then it describes Introductions and Anti-ikigai, and says that the host turns each on (IKI-61-R4).
- Given the page, then the table for 3 to 8 players reads 6 and 12 for 3 players, 3 and 15 for 6 players, and 2 and 14 for 8 players (IKI-61-R5).
- Given the standard rule set, then the directions say 6 minutes for writing, 3 for building, 45 seconds for each board, and that a card in all four circles with two votes scores 4 + 4 = 8 (IKI-61-R6).
- Given a rule set that gives 2 points for each circle and 3 for each vote, then the numbers worked out for the directions give 8 + 6 = 14 for that card (IKI-61-R6).
- Given the page, then the steps under "At a table, with no screens" are the seven steps of the printed rules sheet, in its words (IKI-61-R7).
- Given the page, then under those steps is the table "Blank cards", with the headings of the printed rules sheet and the same numbers as the table for 3 to 8 players (IKI-61-R10).
- Given the page, then the steps under "3 to 8 players" are numbered from 1 to 18 through its five parts (IKI-61-R2).
- Given the solo start screen, when "How this works" is chosen, then the page opens at "Solo Discovery"; given the "Play with friends" screen, then at "Play with friends" (IKI-61-R8, IKI-61-R9).

## Notes and open questions

- Asked for on 2026-11-28: "Write out directions for each game mode", and then for the game of 3 or more players in particular.
- This is delivery slice 14 of IKI-51.
- The page states the numbers of the standard rule set. A room that plays another rule set shows its own numbers in its lobby (IKI-50-R8).
- The solo numbers come from the solo game: the cards and questions of a Quick and a Full game (IKI-2-R2), the 80 characters of a card (IKI-5-R7), the 5 questions of a friend round (IKI-7-R1) and the 3 cards of the final cut (IKI-54-R10).
- "About 20 minutes" for a match is a guide only. Nothing times a whole match.
- The first printed step sends the reader to "the table below". So the page shows that table under the steps, as the sheet does (IKI-61-R10).
- The share of a hand that may be chosen is said in words where the rule set gives a quarter, a half, three quarters or the whole, and as a number in 100 otherwise.
- A game withdrawn from the client has no directions: Patience (IKI-58) and Sweep (IKI-59) are not on the page.
- Since the voyage (IKI-62) was built, the part about Solo Discovery says in two sentences what a voyage is, and the numbered steps under it are those of Classic sort. The voyage's own numbered steps are not on the page yet. The frozen test of the page fixes the nine steps under "Solo Discovery", and a frozen test is changed only with the designer's word (IKI-42). Until then the voyage gives its directions on its own screens: the dock, each island and the arrival each say what to do.
- The links from the solo start screen and from the "Play with friends" screen are plain links that the client follows without loading the page again.
- Open question: should the lobby link to the part of the page for the number of players in the room?
