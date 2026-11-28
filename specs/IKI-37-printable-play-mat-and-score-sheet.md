# IKI-37: Printable play mat and score sheet

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-35 |
| Status | To Do |
| Priority | Medium |
| Story points | 3 |
| Labels | print, tabletop |
| Component | Web client (Vue) |
| Depends on | IKI-9, IKI-39 |

## Summary

A printed play mat showing the four circles for each player to lay cards on, and a score sheet for the group.

## User story

As a player at the table, I want my own Ikigai mat to place cards on, so that my overlaps are visible to everyone.

## Requirements (EARS)

- **IKI-37-R1** (Ubiquitous) The play mat shall show the four-circle diagram of IKI-9 on one page, with every region labelled by name, including the three-circle regions.
- **IKI-37-R2** (Ubiquitous) The play mat shall have a name line and four numbered "circle corner" spaces outside the diagram where a card is laid, and a tick box for each circle beside each space, so that full-size cards can be used with a diagram too small to hold them.
- **IKI-37-R3** (Optional feature) Where the large mat option is chosen, the application shall print the diagram across four pages with overlap marks, to be taped together, big enough to place cards directly on regions.
- **IKI-37-R4** (Ubiquitous) The mat shall use outlines and patterns that remain distinguishable in black and white, with circle symbols matching the cards (IKI-36-R6).
- **IKI-37-R5** (Ubiquitous) The score sheet shall have rows for up to 8 players per table (IKI-40-R25) and columns for cards chosen, funniest votes, most accurate votes and total, with the point values printed in the column headings (IKI-22).
- **IKI-37-R6** (Ubiquitous) The score sheet shall include a results strip per player with spaces to write their Passion, Mission, Profession, Vocation and Ikigai cards.
- **IKI-37-R7** (Event-driven) When the print options specify a number of players, the application shall print that many play mats and one score sheet.
- **IKI-37-R8** (Optional feature) Where vote tokens are turned on, the application shall print a sheet of cut-out tokens, two per player, marked "Funniest" and "Most accurate".

## Diagram

```mermaid
flowchart TD
  A(["Players: 1 to 16, mat size, tokens"]) --> B{Mat size}
  B -- "Single page" --> C["Diagram with labelled regions, name line,<br/>card spaces with circle tick boxes"]
  B -- "Large, four pages" --> D["Diagram tiled over 4 pages with overlap marks"]
  C --> E["Repeat once per player"]
  D --> E
  E --> F["Score sheet: rows for players, columns for points, results strips"]
  F --> G{Vote tokens on?}
  G -- yes --> H["Token sheet: Funniest and Most accurate for each player"]
  G -- no --> I([Browser print])
  H --> I
```

## Acceptance criteria

- Given 5 players and the single-page mat, then 5 mats and 1 score sheet print (IKI-37-R7).
- Given the single-page mat, then all 13 drawable regions are labelled and legible in black and white (IKI-37-R1, IKI-37-R4).
- Given the large mat taped together, then a 63 by 88 mm card fits inside the Ikigai region (IKI-37-R3).
- Given the score sheet, then its headings read "1 per circle", "2 per vote" and "2 per vote" (IKI-37-R5).
- Given tokens on and 6 players, then 12 tokens print (IKI-37-R8).

## Notes and open questions

- On the single-page mat a card is laid in a numbered space and its circles are ticked; the region is then read from the ticks using the key printed on the mat.
- Built with slice 8 on 2026-11-28. Each of the four spaces on the mat is the size of a card laid on its side, 88 by 63 mm, with the four tick boxes under it. The key beside the diagram names all 15 combinations of ticks, which is the 13 regions that can be drawn and the two opposite pairs that cannot (IKI-8-R4).
- The large mat (IKI-37-R3) is the same diagram at about twice the size, one quarter on each of four pages, with marks where the pages meet. Whether a card fits inside its Ikigai region once taped has not been measured on paper.
- One score sheet is printed for each table (IKI-40-R26). Vote tokens are 24 to a page; the two kinds differ in shape as well as in their words.
- Open question: should the mat also be offered blank (unlabelled) for workshops?
