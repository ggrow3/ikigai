# IKI-6: Undo and finish early

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 2 |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-4, IKI-5 |

## Summary

The player can step back through their decisions and can go to results before the deck runs out, then return.

## User story

As a player, I want to correct a mistake and to stop when I have had enough, so that the game never traps me.

## Requirements (EARS)

- **IKI-6-R1** (Ubiquitous) The game shall record every keep, discard and skip made during play in a history list that is saved with the game.
- **IKI-6-R2** (Event-driven) When the player chooses "Undo last card", the game shall remove the card stored by the most recent history entry, if any, and move the deck back one position if that entry advanced the deck.
- **IKI-6-R3** (State-driven) While the history list is empty, the game shall disable "Undo last card".
- **IKI-6-R4** (Event-driven) When the player chooses "Finish and see results" with cards still in the deck, the game shall show the results screen and keep the deck position.
- **IKI-6-R5** (Event-driven) When the player chooses "Back to the cards" on the results screen, the game shall return to the card that was on the table.

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Playing
  Playing --> Playing: keep, discard or skip adds a history entry
  Playing --> Playing: Undo removes the last entry
  Playing --> DeckFinished: last card dealt
  DeckFinished --> Playing: Undo
  Playing --> Results: Finish and see results
  DeckFinished --> Results: See my ikigai
  Results --> Playing: Back to the cards
  Results --> DeckFinished: Back to the cards when deck is empty
```

## Acceptance criteria

- Given card 5 was just kept, when Undo is pressed, then the card is removed and card 5 is on the table again (IKI-6-R2).
- Given an own card was just kept on top of card 5, when Undo is pressed, then the own card is removed and card 5 is still on the table (IKI-6-R2).
- Given a new game, then Undo is disabled (IKI-6-R3).
- Given the page is reloaded mid-game, then Undo still reverses the last action (IKI-6-R1).
- Given card 8 of 20, when the player finishes and then goes back, then card 8 is on the table (IKI-6-R4, IKI-6-R5).

## Notes and open questions

- Cards kept from the friend round (IKI-7) are not in the undo history.
- The choice of a duel and the second-look decision are history entries (IKI-54). The final cut is not, and "Finish and see results" leads to it when more than 3 cards are in all four circles (IKI-54-R10).
- Out of scope: redo.
