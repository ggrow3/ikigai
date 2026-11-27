# IKI-12: Accessibility, keyboard, responsive layout and print

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 3 |
| Labels | solo, prototyped, accessibility |
| Component | Web client (Vue) |
| Depends on | IKI-4, IKI-9 |

## Summary

The game is fully usable by keyboard and screen reader, on a phone or a desktop, and prints a clean copy of the results. These rules also apply to every multiplayer screen.

## User story

As a player using a keyboard, a screen reader or a phone, I want the game to work as well for me as for anyone, so that I am not excluded.

## Requirements (EARS)

- **IKI-12-R1** (State-driven) While a card is on the table and focus is not in a text field, the game shall toggle circles on keys 1 to 4, keep the card on Enter, and discard or skip on Backspace.
- **IKI-12-R2** (State-driven) While focus is in a text field, the game shall not act on the 1 to 4 or Backspace shortcuts, and Enter shall keep the card.
- **IKI-12-R3** (Event-driven) When a new screen or card is shown, the game shall move focus to its text field if it has one, otherwise to its main heading.
- **IKI-12-R4** (Ubiquitous) The game shall expose circle toggles and diagram regions as buttons with a pressed state, and shall never use colour as the only indication of state.
- **IKI-12-R5** (Ubiquitous) The game shall show a visible focus indicator on every interactive element.
- **IKI-12-R6** (Optional feature) Where the user has asked for reduced motion, the game shall not animate cards.
- **IKI-12-R7** (State-driven) While the viewport is 520 pixels wide or less, the game shall stack the four toggles in one column and shall not scroll horizontally.
- **IKI-12-R8** (Optional feature) Where the device has no hover-capable pointer, the game shall hide keyboard shortcut hints.
- **IKI-12-R9** (Event-driven) When the player prints the results screen, the game shall print the diagram in colour and the summary, without buttons or the region panel.

### Checklist

| Check | Target |
|---|---|
| Keyboard-only full game | No pointer needed from start screen to results |
| Text contrast | At least 4.5 to 1 for body text |
| Touch targets | At least 44 pixels high |
| Zoom | Usable at 200 percent |
| Screen reader names | Every button and region has a spoken name |

## Diagram

```mermaid
flowchart TD
  K([Key pressed]) --> A{Card on the table?}
  A -- no --> X[Ignore]
  A -- yes --> F{Focus in a text field?}
  F -- yes --> E{Enter?}
  E -- yes --> Keep[Keep card]
  E -- no --> T[Type normally]
  F -- no --> W{Which key?}
  W -- "1 to 4" --> Tog[Toggle that circle]
  W -- "Enter, focus not on a button" --> Keep
  W -- Backspace --> Dis[Discard or skip]
  W -- other --> X
```

## Acceptance criteria

- Given a deck card and focus on the page body, when 1, 4 and Enter are pressed, then a card in love and paid is kept (IKI-12-R1).
- Given focus in the answer field, when "2" is typed, then the character is entered and no circle toggles (IKI-12-R2).
- Given a 375 pixel wide viewport, then toggles are in one column and the page has no horizontal scroll (IKI-12-R7).
- Given reduced motion is set, then cards appear without animation (IKI-12-R6).
- Given print preview of results, then no buttons are visible and the circles are coloured (IKI-12-R9).
- The checklist passes on the start, play, friend round and results screens.

## Notes and open questions

- Automated accessibility checks run in the pipeline (IKI-31); the checklist is also done by hand before release.
