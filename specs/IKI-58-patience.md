# IKI-58: Patience — a solo game you can win or lose

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | Withdrawn |
| Priority | Medium |
| Story points | 8 |
| Labels | solo, game-design |
| Component | Web client (Vue), API |
| Depends on | IKI-2, IKI-3, IKI-4, IKI-8, IKI-9, IKI-11, IKI-12 |

## Summary

**Withdrawn on 2026-11-28.** Patience was built, played and removed: it was not fun. This ticket is kept as the record of what was tried. Nothing below is built or to be built.

A third solo game beside Quick and Full, played like a game of patience. Twenty cards lie face up in four columns, and only the bottom card of a column can be taken. Each circle has room for six cards, and only three cards may be discarded. The player is out when Passion, Mission, Profession, Vocation and Ikigai each hold a card.

## User story

As a player on my own, I want a game with a goal I can miss and limits I must plan around, so that I want to play it again.

## Requirements (EARS)

Starting:

- **IKI-58-R1** (Ubiquitous) The start screen shall offer a Patience game beside the Quick game and the Full game, with the words "20 cards · win or lose".
- **IKI-58-R2** (Event-driven) When the player chooses Patience, the game shall discard any saved game, draw 20 deck cards at random without repeats and no prompt cards, and lay them face up in 4 columns of 5.

Taking a card:

- **IKI-58-R3** (Ubiquitous) The game shall show the text of every card in every column, and shall mark the bottom card of each column as free.
- **IKI-58-R4** (Event-driven) When the player takes a free card, the game shall put it on the table with the four circle toggles, all off, and with Keep, Discard and "Put it back".
- **IKI-58-R5** (Event-driven) When the player puts the card on the table back, the game shall return it to the bottom of its column and count no turn.
- **IKI-58-R6** (Unwanted behaviour) If the player chooses a card that is not free, then the game shall leave it where it is and say "Only the bottom card of a column can be taken."

The limits:

- **IKI-58-R7** (Ubiquitous) Each circle shall have 6 places, and a kept card shall use one place in every circle it is kept in.
- **IKI-58-R8** (State-driven) While a circle has no place left, the game shall disable that circle's toggle on the card on the table and say that the circle is full.
- **IKI-58-R9** (Ubiquitous) The game shall allow 3 discards in a Patience game.
- **IKI-58-R10** (State-driven) While no discard is left, the game shall disable Discard.
- **IKI-58-R11** (Ubiquitous) The game shall show the places left in each circle, the discards left, and for each of the regions Passion, Mission, Profession, Vocation and Ikigai whether it holds a card, in words as well as colour.
- **IKI-58-R12** (Event-driven) When the player keeps or discards the card on the table, the game shall count one turn, take the card out of its column, and save the game.

Winning and losing:

- **IKI-58-R13** (Event-driven) When Passion, Mission, Profession, Vocation and Ikigai each hold at least one card, the game shall end the game as won and show "You are out in N turns", where N is the number of turns counted.
- **IKI-58-R14** (Event-driven) When the game is not won and either every column is empty or no circle has a place left, the game shall end the game as lost and name the regions that hold no card.
- **IKI-58-R15** (Event-driven) When the player chooses "Give up" and confirms it, the game shall end the game as lost and name the regions that hold no card.
- **IKI-58-R16** (Event-driven) When a Patience game ends, the game shall offer "See my ikigai", which shows the results of IKI-9 and IKI-10 for the cards kept, and "Play Patience again".
- **IKI-58-R17** (Event-driven) When a Patience game is won in fewer turns than the best kept in the browser, or none is kept, the game shall keep the number of turns in the browser as the best.
- **IKI-58-R18** (State-driven) While a best number of turns is kept in the browser, the start screen shall show "Best: out in N turns" under Patience.

What Patience leaves out:

- **IKI-58-R19** (Ubiquitous) A Patience game shall offer no own card, no friend round, no duel, no second look and no final cut.
- **IKI-58-R20** (Event-driven) When the player chooses Undo in a Patience game that has not ended, the game shall take back the latest keep or discard, return its card to the bottom of its column, give back its places or its discard, and count one turn fewer.

## Diagram

```mermaid
flowchart TD
  A([Patience chosen]) --> B["20 deck cards face up, 4 columns of 5"]
  B --> C{Take a free card}
  C --> T["Card on the table"]
  T -- "Put it back" --> C
  T -- "Keep in circles with a place left" --> K["Uses one place in each circle. One turn"]
  T -- "Discard, while discards are left" --> D["One discard used. One turn"]
  K --> W{"Passion, Mission, Profession, Vocation and Ikigai each hold a card?"}
  W -- yes --> O(["Out in N turns"])
  W -- no --> L
  D --> L{"Every column empty, or no place left in any circle?"}
  L -- yes --> X(["Lost: the empty regions are named"])
  L -- no --> C
  C -- "Give up" --> X
  O --> R["See my ikigai, or play Patience again"]
  X --> R
```

## Acceptance criteria

- Given the start screen, then it offers Quick, Full and Patience, and Patience reads "20 cards · win or lose" (IKI-58-R1).
- Given Patience is chosen, then 20 different deck cards are shown in 4 columns of 5, none is a prompt card, and exactly 4 cards are marked free (IKI-58-R2, IKI-58-R3).
- Given the third card of a column is chosen, then nothing moves and the message of IKI-58-R6 is shown (IKI-58-R6).
- Given a free card is taken and put back, then the columns are as before and the turn count is unchanged (IKI-58-R4, IKI-58-R5).
- Given a card kept in love and good, then love and good each show 5 places left, needs and paid show 6, the turn count is 1, and the card above it in its column is now free (IKI-58-R7, IKI-58-R11, IKI-58-R12).
- Given 6 cards kept in love, when a seventh card is on the table, then the love toggle is disabled and says the circle is full (IKI-58-R8).
- Given 3 cards discarded, when a fourth card is on the table, then Discard is disabled and "0 discards left" is shown (IKI-58-R9, IKI-58-R10, IKI-58-R11).
- Given cards kept in love and good, love and needs, good and paid, needs and paid, and in all four circles, in 5 turns, then the game ends with "You are out in 5 turns" (IKI-58-R13).
- Given a card kept in love, good and needs only, then Passion does not count as holding a card (IKI-58-R13, IKI-8).
- Given the last card of the last column is discarded with Vocation and Ikigai empty, then the game is lost and names Vocation and Ikigai (IKI-58-R14).
- Given every circle has no place left and Mission is empty, then the game is lost at once and names Mission (IKI-58-R14).
- Given "Give up" is chosen and then not confirmed, then the game goes on; given it is confirmed, then the game is lost (IKI-58-R15).
- Given a lost game with 7 kept cards, when "See my ikigai" is chosen, then the results show those 7 cards in their regions (IKI-58-R16).
- Given a best of 9 turns, when a game is won in 7, then the start screen reads "Best: out in 7 turns"; when the next is won in 8, it still reads 7 (IKI-58-R17, IKI-58-R18).
- Given a Patience game, then "Write your own card" and "Friend round" are not offered, and no duel, second look or final cut appears (IKI-58-R19).
- Given a card kept in three circles on turn 4, when Undo is chosen, then the card is the free card of its column again, those three circles each have one more place, and the turn count is 3 (IKI-58-R20).
- Given a Patience game in progress, when the page is reloaded and Continue is chosen, then the columns, the kept cards, the places, the discards and the turn count are as they were (IKI-58-R12, IKI-11).

## Notes and open questions

- Decided on 2026-11-28, with IKI-59, because the solo game could not be won or lost and needed no planning. Which circles a card fits is still the player's own judgement, so the puzzle comes from what runs out: places, discards and the order of the columns.
- The numbers 20, 4, 5, 6 and 3 are solo numbers, written here as the numbers of IKI-2 are. They are first guesses. Being out needs at least 12 of the 24 places: three in each circle. Open question: are 6 places and 3 discards too easy or too hard? Play it and tune.
- A card counts for exactly one region, the one its circles give (IKI-8). A card in three circles, or in two opposite circles, is kept and uses places but brings the player no nearer to being out.
- A turn is a keep or a discard. Taking a card and putting it back is free, so the player can read a card closely before spending a turn.
- The game ends as soon as the player is out. Cards still in the columns are not played. Open question: should the player be able to play on after being out, to fill their diagram?
- Nothing stops a player from keeping a card in circles it does not fit, to get out. The game does not judge that. The results they then see are not theirs.
- These rules belong to the SoloGame aggregate in the client's Reflection context (IKI-34-R16). The saved game (IKI-11) gains the mode `patience`, the cards taken and the turn count; the client and the API clean them as they clean the rest, and both are held to cases in `shared/rule-cases.json`.
- The best number of turns is kept in the browser only, as the last result of IKI-56 is, and is not part of the saved game.
- Keyboard and screen reader use follow IKI-12: each card in a column is a button with its text as its name, and a free card says so in words. The columns stack on a phone so that nothing scrolls sideways (IKI-53-R22).
- The card on the table carries the deck shape (IKI-53-R23).
- Themes, rare cards and the card of the day (IKI-55) are not dealt into a Patience game. The reading and the ikigai sentence (IKI-56) appear on its results as on any other.
- Patience was delivery slice 11 of IKI-51. Its code, its tests and its shared cases were removed on 2026-11-28, when it was played and found not to be fun. A saved game with the mode `patience` is no longer a saved game: the client and the API refuse it, and the player starts afresh.
- Why it was not fun, as far as can be told: Patience and Sweep (IKI-59) each put a puzzle on top of the same move, a card and four switches. The puzzle had nothing to do with the player. IKI-62 changes the move itself.
- What was built on 2026-11-28, before it was removed. Choices made where this ticket leaves room:
  - A game of Patience is a SoloGame with the mode `patience`, so saving, Continue, export, import and the results work as for any solo game. Its deck holds the 20 cards column by column, top to bottom.
  - The saved game gains three marks: `at` on a history entry (the place of the card that was kept or discarded), `table` (the card on the table) and `gaveUp`. The client and the API keep each where it names a deck card of the deck, and refuse a Patience game whose deck is not 20 deck cards.
  - A saved Patience game is read back by playing its history again from the deck. It is played as far as it can be right; what follows is dropped with its cards, as the rest of a saved game is read leniently (IKI-11).
  - Taking a card while another is on the table puts the first one back.
  - Undo also puts a card on the table back. It is refused once the game has ended.
  - The card on the table is saved too, so a reload comes back to it.
  - The start screen's Continue button shows for a saved Patience game as for any other.
  - Not built: an entry for the Patience table in the gallery (IKI-51-R10). The list of planned screens is held by frozen tests, and adding to it needs a decision.
