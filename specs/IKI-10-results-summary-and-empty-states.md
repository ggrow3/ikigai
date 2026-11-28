# IKI-10: Results summary and empty states

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 3 |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-8, IKI-9 |

## Summary

Below the diagram, a written summary lists every kept card by region, strongest overlaps first, with a lead sentence that adapts to what the player has.

## User story

As a player, I want my results in words as well as a picture, so that I can read, print and act on them.

## Requirements (EARS)

- **IKI-10-R1** (Ubiquitous) The summary shall list regions in this order: Ikigai; the two-circle regions Passion, Mission, Profession, Vocation; the three-circle regions under "One circle away"; the opposite pairs under "Nearly there"; the single circles under "One circle so far".
- **IKI-10-R2** (Ubiquitous) The summary shall always show the Ikigai section and shall omit any other section that has no cards.
- **IKI-10-R3** (Ubiquitous) The summary shall tag cards written by the player as "yours" and cards from the friend round as "friend".
- **IKI-10-R4** (State-driven) While at least one card is in all four circles, the lead sentence shall state how many Ikigai candidates there are.
- **IKI-10-R5** (State-driven) While no card is in all four circles and at least one card is in two or more, the lead sentence shall name the overlap with the most cards and ask which of those could grow into the missing circles.
- **IKI-10-R6** (Unwanted behaviour) If no cards have been kept, then the lead sentence shall tell the player to go back and place some cards.
- **IKI-10-R7** (Event-driven) When the player chooses "Play again" and confirms, the game shall erase the saved game and return to the start screen.

## Diagram

```mermaid
flowchart TD
  A([Results opened]) --> B{Any cards kept?}
  B -- no --> E1["Lead: go back and place a few cards"]
  B -- yes --> C{Any card in all four circles?}
  C -- yes --> E2["Lead: n cards are your ikigai candidates"]
  C -- no --> D{Any card in two or more circles?}
  D -- yes --> E3["Lead: fullest overlap is X, what could grow?"]
  D -- no --> E4["Lead: ask of each card which other circles it could fit"]
  E1 --> S["Render sections in fixed order, hiding empty ones except Ikigai"]
  E2 --> S
  E3 --> S
  E4 --> S
```

## Acceptance criteria

- Given 1 Ikigai card, then the lead reads "1 card landed in all four circles. This is your ikigai candidate." (IKI-10-R4).
- Given no Ikigai card, 3 Passion cards and 1 Mission card, then the lead names Passion with 3 cards (IKI-10-R5).
- Given two overlaps tie on count, then the one with more circles is named (IKI-10-R5).
- Given no three-circle cards, then no "One circle away" heading appears (IKI-10-R2).
- Given a card kept from the friend round, then it carries the tag "friend" (IKI-10-R3).
- Given "Play again" is pressed, then nothing is erased until "Yes, start over" is pressed (IKI-10-R7).

## Notes and open questions

- Each region in the summary shows the note defined in IKI-8.
- IKI-56 adds a reading, the ikigai sentence, "Then and now" and a picture to the results screen. The reading is counts in words, shown above the diagram; the lead sentence stays as it is.
- Before "Play again" erases the game (IKI-10-R7), the last result is stored in the browser (IKI-56-R11).
- Out of scope: suggested next steps or coaching text beyond the region notes.
