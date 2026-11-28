# IKI-55: Surprise — card of the day, themed decks and rare cards

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 8 |
| Labels | solo, content |
| Component | Web client (Vue), API |
| Depends on | IKI-2, IKI-3, IKI-5, IKI-11 |

## Summary

Three things make one solo game differ from the last: a prompt that changes every day and is the same for every player, a theme the player may choose for the deck, and a few rare cards that turn up in only some games.

## User story

As a player, I want a reason to come back and a game that is not the same twice, so that I play more than once.

## Requirements (EARS)

Themed decks:

- **IKI-55-R1** (Ubiquitous) The game shall hold three themes, Work, Play and Ten years from now, each with a pool of 12 deck cards and 4 prompts, one prompt for each circle.
- **IKI-55-R2** (Ubiquitous) The start screen shall offer the theme choices None, Work, Play and Ten years from now, with None chosen at first.
- **IKI-55-R3** (Optional feature) Where a theme is chosen, the game shall draw 6 of a Quick game's deck cards, or 12 of a Full game's, from the theme's pool, and the rest from the main pool.
- **IKI-55-R4** (Optional feature) Where a theme is chosen, the game shall draw 2 of a Quick game's prompts, or 4 of a Full game's, from the theme's prompts, each in place of a main prompt of the same circle.
- **IKI-55-R5** (State-driven) While a theme card or a theme prompt is on the table, the game shall show the theme's name on it.
- **IKI-55-R6** (Unwanted behaviour) If a saved game names a theme the game does not hold, then the client and the API shall treat the game as having no theme.

Rare cards:

- **IKI-55-R7** (Ubiquitous) The game shall hold a pool of 8 rare cards.
- **IKI-55-R8** (Event-driven) When a new game starts, the game shall, with a chance of 1 in 4 in a Quick game or 1 in 2 in a Full game, put one rare card chosen at random in place of one deck card drawn from the main pool.
- **IKI-55-R9** (State-driven) While a rare card is on the table, the game shall mark it "Rare" in words as well as colour.

Card of the day:

- **IKI-55-R10** (Ubiquitous) The game shall hold a list of 60 daily prompts, each with a circle.
- **IKI-55-R11** (Ubiquitous) The game shall take as the card of the day the daily prompt whose place in the list is the number of days since 1 January 2026 in Coordinated Universal Time, divided by 60, remainder taken.
- **IKI-55-R12** (State-driven) While the player has not answered the card of the day, the start screen shall show its question under the heading "Card of the day".
- **IKI-55-R13** (Event-driven) When a new game starts on a day whose card the player has not answered, the game shall put the card of the day first in the deck, in place of one drawn prompt of the same circle.
- **IKI-55-R14** (Event-driven) When the player chooses "Answer today's card" with a saved game, the game shall show the card of the day as a prompt card and, if the answer is kept, add the card to the saved game without moving the deck position.
- **IKI-55-R15** (Event-driven) When the player keeps or skips the card of the day, the game shall record that day as answered in the browser.
- **IKI-55-R16** (State-driven) While the player has answered the card of the day, the start screen shall show "Today's card is done. A new one comes tomorrow."

## Diagram

```mermaid
flowchart TD
  A(["New game: mode and theme"]) --> B{Theme chosen?}
  B -- no --> C["Draw every deck card and prompt from the main pools (IKI-3)"]
  B -- yes --> D["Draw 6 or 12 deck cards and 2 or 4 prompts from the theme, the rest from the main pools"]
  C --> E{Rare card this game? 1 in 4 Quick, 1 in 2 Full}
  D --> E
  E -- yes --> F["One rare card takes the place of one main deck card"]
  E -- no --> G["Shuffle into one deck order"]
  F --> G
  G --> H{Card of the day not yet answered?}
  H -- yes --> I["Card of the day goes first, in place of a prompt of its circle"]
  H -- no --> J(["Deal card 1"])
  I --> J
```

## Acceptance criteria

- Given the start screen, then the theme choice shows None, Work, Play and Ten years from now, and None is chosen (IKI-55-R2).
- Given a Quick game with the theme Work, then the deck has 20 items, 6 of its 14 deck cards and 2 of its 6 prompts are from Work, and every circle still has at least one prompt (IKI-55-R1, IKI-55-R3, IKI-55-R4).
- Given a Full game with the theme Play, then the deck has 45 items, 12 of its 33 deck cards are from Play, and each circle has 2 main prompts and 1 Play prompt (IKI-55-R3, IKI-55-R4).
- Given a theme card on the table, then the theme's name is shown on it (IKI-55-R5).
- Given a saved game with the theme `bogus`, when it is loaded, then it plays as a game with no theme, and the API stores it so (IKI-55-R6).
- Given a fixed random source that grants the rare card, then the deck holds exactly one rare card, the number of deck cards is unchanged, and the card shows the word "Rare" (IKI-55-R7, IKI-55-R8, IKI-55-R9).
- Given 1,000 new Quick games with a seeded random source, then between 200 and 300 hold a rare card, and none holds two (IKI-55-R8).
- Given two browsers set to different time zones at the same moment, then both show the same card of the day (IKI-55-R10, IKI-55-R11).
- Given 2 January 2026 in Coordinated Universal Time, then the card of the day is the second prompt of the list; given 2 March 2026, the first again (IKI-55-R11).
- Given the card of the day is not answered and belongs to the needs circle, when a Quick game starts, then card 1 of 20 is the card of the day and the deck still has 6 prompts (IKI-55-R13).
- Given a saved game at card 7, when "Answer today's card" is chosen and the answer is kept, then the kept count is one higher and card 7 is on the table on Continue (IKI-55-R14).
- Given the card of the day was kept or skipped, when the start screen is shown again on the same day, then it reads "Today's card is done. A new one comes tomorrow." and a new game that day does not deal it (IKI-55-R13, IKI-55-R15, IKI-55-R16).

## Notes and open questions

- Decided on 2026-11-28, with IKI-54 and IKI-56, to make the solo game more entertaining. Nothing here is in the prototype `index.html`.
- The cards must be written: 36 theme cards, 12 theme prompts, 8 rare cards and 60 daily prompts. They go in the client's content folder with the main deck (IKI-34), in wording original to this project, and the owner reads them before they are used.
- The sizes of a game do not change: 20 and 45 cards, with 6 and 12 prompts (IKI-2-R2). Theme cards and rare cards are deck cards, and a kept one has the source `deck`. A kept answer to a theme prompt or to the card of the day has the source `prompt`.
- "The pool" in IKI-3-R2 and the prompts of IKI-3-R3 mean, in a themed game, the main pool and the theme's pool together, split as IKI-55-R3 and IKI-55-R4 say.
- A rare card is sorted like any deck card (IKI-4) and may be in a duel (IKI-54). It is odd or funny, not worth more.
- The card of the day is worked out in the browser from the date, so it needs no server and works offline. Which day has been answered is kept in the browser only; on another device the card is offered again.
- A card of the day added to a saved game is an entry in the undo history, as an own card is (IKI-6).
- The saved game (IKI-11) gains the theme's name and the marks on deck items for theme, rare and daily cards. A saved game without them is still valid.
- The chances and the pool sizes are solo numbers, written here as the numbers of IKI-2 are; the rule set of IKI-50 holds the numbers of a match only.
- Out of scope: theme and rare cards in the print-and-play edition (IKI-36), and themes in a match.
- Open question: should a rare card that was dealt in the last game be left out of the next one?
- Not in a delivery slice of IKI-51 yet. A slice must be added before this is built.
