# IKI-9: Results diagram and region selection

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | solo, prototyped, diagram |
| Component | Web client (Vue) |
| Depends on | IKI-8, IKI-30 |

## Summary

The results screen draws the four-circle diagram with a count in every region. Choosing a region lists its cards. The diagram is a reusable Vue component, also used by multiplayer (IKI-23).

## User story

As a player, I want to see my cards on the familiar Ikigai picture, so that the overlaps are obvious at a glance.

## Requirements (EARS)

- **IKI-9-R1** (Ubiquitous) The diagram shall draw four circles of radius 180 in a 730 by 700 coordinate space, centred at love (365, 200), good (238, 350), needs (492, 350) and paid (365, 500), in green, yellow, pink and orange, blended so that overlaps darken.
- **IKI-9-R2** (Ubiquitous) The diagram shall label the four circles, Passion, Mission, Profession, Vocation and Ikigai, and shall show a count badge in each of the 13 drawable regions.
- **IKI-9-R3** (State-driven) While a region holds no cards, the diagram shall show its badge dimmed with the count 0.
- **IKI-9-R4** (Event-driven) When the player clicks or taps inside the diagram, the game shall select the region whose set of circles contains that point.
- **IKI-9-R5** (Event-driven) When the player focuses a region badge and presses Enter or Space, the game shall select that region.
- **IKI-9-R6** (Event-driven) When a region is selected, the game shall show its name, its note, its card count and its cards in a panel beside the diagram, and mark the badge as selected.
- **IKI-9-R7** (Event-driven) When the results screen opens, the game shall select the Ikigai region.
- **IKI-9-R8** (Ubiquitous) The diagram component shall take a list of cards as its input and emit the selected region key, and shall hold no game state of its own.

## Diagram

```mermaid
flowchart TD
  In([Cards]) --> G["Group cards by region key (IKI-8)"]
  G --> D["Draw four circles, labels and 13 count badges"]
  D --> W{Player input}
  W -- "click or tap at x, y" --> H["Find circles whose centre is within 180 of the point"]
  H --> K["Join circle names into a region key"]
  W -- "Enter or Space on a badge" --> K
  K --> V{Drawable region?}
  V -- yes --> Sel["Select region, update panel, mark badge"]
  V -- no --> D
  Sel --> D
```

## Acceptance criteria

- Given 2 Passion cards and 0 Vocation cards, then the Passion badge reads 2 and the Vocation badge reads 0 and is dimmed (IKI-9-R2, IKI-9-R3).
- Given the results screen has just opened with 1 Ikigai card, then the panel is titled "Ikigai" and lists that card (IKI-9-R7).
- Given a click at the centre of the top circle's outer area, then "What you love" is selected (IKI-9-R4).
- Given keyboard focus on the Mission badge, when Enter is pressed, then the panel shows Mission and focus stays on that badge (IKI-9-R5, IKI-9-R6).
- Each region badge exposes an accessible name such as "Passion: 2 cards" (IKI-12).
- The component renders correctly when given only a card list as a prop (IKI-9-R8).

## Notes and open questions

- On screens at least 820 pixels wide the panel sits beside the diagram; below that it stacks underneath.
- Opposite-pair cards are not drawn (IKI-8-R4).
