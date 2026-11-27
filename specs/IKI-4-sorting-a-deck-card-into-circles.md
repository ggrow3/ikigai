# IKI-4: Sorting a deck card into circles

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-3 |

## Summary

For each ready-made card the player chooses every circle it fits and keeps it, or discards it.

## User story

As a player, I want to place a card in more than one circle, so that overlaps between the circles emerge.

## Requirements (EARS)

- **IKI-4-R1** (State-driven) While a deck card is on the table, the game shall show its text and four circle toggles, all off.
- **IKI-4-R2** (Event-driven) When the player activates a circle toggle, the game shall switch that circle on or off for the current card and show the state with a tick as well as colour.
- **IKI-4-R3** (State-driven) While no circle is selected, the game shall disable Keep and show "Choose at least one circle, or discard."
- **IKI-4-R4** (Event-driven) When the player keeps the card, the game shall store a card with a unique id, the card text, source `deck`, and the selected circles in the fixed order love, good, needs, paid, and then deal the next card.
- **IKI-4-R5** (Event-driven) When the player discards the card, the game shall deal the next card without storing anything.
- **IKI-4-R6** (Ubiquitous) The game shall save the game state after every keep and discard.

## Diagram

```mermaid
stateDiagram-v2
  [*] --> NoneSelected: card dealt
  NoneSelected --> SomeSelected: toggle a circle on
  SomeSelected --> SomeSelected: toggle another circle
  SomeSelected --> NoneSelected: last circle toggled off
  NoneSelected --> [*]: Discard
  SomeSelected --> [*]: Discard
  SomeSelected --> [*]: Keep stores the card
  note right of NoneSelected
    Keep is disabled
  end note
```

## Acceptance criteria

- Given a deck card with no circles selected, then Keep is disabled and the hint is shown (IKI-4-R3).
- Given love and paid are selected, when Keep is pressed, then a card with circles `[love, paid]` and source `deck` is stored and the next card is shown (IKI-4-R4).
- Given circles were selected in the order paid then love, then the stored order is still `[love, paid]` (IKI-4-R4).
- Given any card, when Discard is pressed, then the kept-card count is unchanged and the position advances by one (IKI-4-R5).
- Given a keep, when the page is reloaded, then the kept card is still present (IKI-4-R6).

## Notes and open questions

- Toggles are buttons with `aria-pressed` (see IKI-12).
- Out of scope: editing the text of a deck card.
