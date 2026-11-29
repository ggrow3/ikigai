# IKI-2: Start screen and game modes

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 2 |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-11, IKI-30 |

## Summary

The first screen explains the game and offers a Quick or Full game, continuing a saved game, or importing one.

## User story

As a player, I want to choose how long a game I play and pick up where I left off, so that the game fits the time I have.

## Requirements (EARS)

- **IKI-2-R1** (Event-driven) When the page loads, the game shall show the start screen with the title, a how-to-play paragraph, and a notice that cards are saved without an account (IKI-11).
- **IKI-2-R2** (Ubiquitous) The game shall offer a Quick game of 20 cards (16 deck cards and 4 prompt cards) and a Full game of 45 cards (37 deck cards and 8 prompt cards).
- **IKI-2-R3** (State-driven) While a saved game exists, the start screen shall show a Continue button stating how many cards have been kept, and a warning that a new game replaces the saved one.
- **IKI-2-R4** (Event-driven) When the player chooses Quick or Full, the game shall discard any saved game, build a new deck (IKI-3) and show the first card.
- **IKI-2-R5** (Event-driven) When the player chooses Continue, the game shall resume at the saved phase with the saved cards.
- **IKI-2-R6** (Unwanted behaviour) If the player imports a file that is not a valid saved game, then the game shall keep the current state and show "That file is not a saved Ikigai game."

## Diagram

```mermaid
flowchart TD
  Load([Page loads]) --> Saved{Saved game exists?}
  Saved -- yes --> StartC["Start screen with Continue"]
  Saved -- no --> StartN["Start screen"]
  StartC -- Continue --> Resume["Resume saved phase"]
  StartC -- Quick or Full --> New["Erase saved game, build deck"]
  StartN -- Quick or Full --> New
  StartC -- Import --> Check{File valid?}
  StartN -- Import --> Check
  Check -- yes --> Resume
  Check -- no --> Msg["Show error, stay on start screen"]
  New --> First["Show card 1"]
```

## Acceptance criteria

- Given no saved game, when the page loads, then Quick game is the focused primary button and no Continue button is shown (IKI-2-R1, IKI-2-R3).
- Given a saved game with 19 kept cards, when the page loads, then "Continue your game (19 cards kept)" is shown (IKI-2-R3).
- Given the start screen, when Quick is chosen, then the header reads "Card 1 of 20"; when Full is chosen, "Card 1 of 45" (IKI-2-R2, IKI-2-R4).
- Given a results screen was showing before reload, when Continue is chosen, then the results screen is shown again (IKI-2-R5).
- Given a JSON file containing `{"hello":1}`, when it is imported, then the error text is shown and nothing else changes (IKI-2-R6).

## Notes and open questions

- Stated durations (about 10 and 25 minutes) are guidance text only; nothing is timed.
- The start screen also shows the theme choice and the card of the day (IKI-55). Neither changes the sizes of IKI-2-R2.
- IKI-2-R2 was changed on 2026-11-28 so that a player has fewer questions to answer in writing: a Quick game had 14 deck cards and 6 prompts, a Full game 33 and 12. The totals of 20 and 45 did not change. The prototype `index.html` still deals the old numbers.
- The start screen also offers the Patience game (IKI-58-R1), with its best result. It is a game of its own, not a size of the game of IKI-2-R2, and choosing it discards a saved game as IKI-2-R4 says of Quick and Full. The Sweep game (IKI-59) was withdrawn.
- Since 2026-11-29 the mark above the title is the ikigai itself: the four circles of the diagram, overlapping, in their colours. It was four dots in a row, which did not look like an ikigai.
- Out of scope: custom deck sizes.
