# IKI-36: Printable card sheets

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-35 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | print, tabletop |
| Component | Web client (Vue) |
| Depends on | IKI-30, IKI-39 |

## Summary

The deck, prompt cards and blank write-in cards are laid out as cut-out sheets of standard playing-card size.

## User story

As a host, I want cards that print cleanly and cut easily, so that making the deck takes minutes, not an evening.

## Requirements (EARS)

- **IKI-36-R1** (Ubiquitous) Each printed card shall measure 63 mm by 88 mm, laid out 9 to a page in a 3 by 3 grid on A4 and US Letter in portrait.
- **IKI-36-R2** (Ubiquitous) Each sheet shall show thin cut lines between cards and crop marks at the page edge, and shall keep all text at least 4 mm inside each card's edge.
- **IKI-36-R3** (Ubiquitous) A deck card shall show its text in large type, the word "Ikigai" and a small card number.
- **IKI-36-R4** (Ubiquitous) A prompt card shall show its question, its circle's name, the circle's colour band and the circle's symbol, and a ruled space to write on if the group prefers to keep answers on the card.
- **IKI-36-R5** (Ubiquitous) A blank card shall show a circle's name, colour band and symbol, the line "About: ____", and ruled lines for a short handwritten statement.
- **IKI-36-R6** (Ubiquitous) Each circle shall have a distinct symbol and pattern as well as a colour, so that cards are distinguishable in black and white: love a heart, good a star, needs a globe, paid a coin.
- **IKI-36-R7** (Ubiquitous) The sheets shall be ordered deck cards first, then prompt cards, then blank cards, with a page header that is outside the cut area and names the sheet type and page number.
- **IKI-36-R8** (Optional feature) Where card backs are turned on, the application shall add a back sheet after each front sheet, mirrored for double-sided printing on the long edge, with a 3 mm tolerance pattern that still looks right if alignment is slightly off.
- **IKI-36-R9** (Unwanted behaviour) If a card's text is too long for the large type, then the layout shall reduce the type size in steps down to a stated minimum of 11 point and never clip the text.
- **IKI-36-R10** (Ubiquitous) A card shall never be split across two pages.

### Default set (4 players, Full deck)

| Sheet type | Cards | Pages |
|---|---|---|
| Deck cards | 45 | 5 |
| Prompt cards | 16 (4 per circle) | 2, with 2 spare blanks |
| Blank cards | 48 needed (12 per circle), 54 printed | 6 |
| Total | 117 cut cards | 13 |

## Diagram

```mermaid
flowchart TD
  A([Print options from IKI-39]) --> B["Collect cards: deck, prompts, custom, blanks"]
  B --> C["Split into pages of 9"]
  C --> D["For each card choose a template: deck, prompt or blank"]
  D --> E{Text fits at large size?}
  E -- no --> F["Step type size down, minimum 11 pt"]
  F --> E
  E -- yes --> G["Place card in 3 by 3 grid with cut lines and crop marks"]
  G --> H{Card backs on?}
  H -- yes --> I["Insert mirrored back sheet after the front sheet"]
  H -- no --> J["Next page"]
  I --> J
  J --> K([Browser print])
```

## Acceptance criteria

- Given a sheet printed at 100 percent scale on A4 and on US Letter, then a ruler measures each card at 63 by 88 mm within 1 mm (IKI-36-R1).
- Given the default set, then the card sheets come to 13 pages without backs and 26 with backs (IKI-36-R7, IKI-36-R8).
- Given a sheet printed in black and white, then the four kinds of blank card can be told apart by symbol and pattern (IKI-36-R6).
- Given the longest deck card, "Keeping things running behind the scenes", then it is fully visible on its card (IKI-36-R9).
- Given a double-sided print on the long edge, then each back lines up with its front within 3 mm (IKI-36-R8).
- Given the print preview, then the page instructs "Print at 100% or Actual size" on the first sheet's header (IKI-36-R2).

## Notes and open questions

- 63 by 88 mm is standard poker size, so the cards fit ordinary card sleeves; printing on 160 to 200 gsm card stock, or sleeving paper prints with a spare playing card behind, is recommended on the rules sheet.
- Layout is done with print style sheets and page-break rules in the Vue print view; no document library is required.
- Built with slice 8 on 2026-11-28. On the screen each card measures 63 by 88 mm on both paper sizes. It has not been printed and measured with a ruler, and a double-sided print has not been tried, so the first, fourth and fifth acceptance criteria are still open.
- The type on a card steps by the length of its text: 16 point up to 28 characters, 13 point up to 56, and 11 point beyond (IKI-36-R9). The longest text a card may have, 80 characters, fits at 11 point.
- A back sheet is laid out mirrored left to right, for turning the paper on its long edge. The back is one criss-cross pattern edge to edge with no frame, so that a few millimetres of drift do not show (IKI-36-R8).
- The patterns of IKI-36-R6 are: love diagonal lines, good upright lines, needs dots, paid level lines. In black and white the colour fills are left out and the symbol, the name and the pattern remain.
- On US Letter the nine cards leave under 8 mm above and below, so the header and the top and bottom crop marks sit close to the paper's edge. A printer that cannot print that near the edge will lose part of them, but not the cards.
- Open question: is a smaller "mini" card size wanted to save paper?
