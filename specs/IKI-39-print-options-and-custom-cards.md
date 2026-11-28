# IKI-39: Print options and custom cards

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-35 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | print, tabletop |
| Component | Web client (Vue) |
| Depends on | IKI-30, IKI-11 |

## Summary

The "Print the game" page, where the host chooses what to print, sees a preview and page count, and can add their own cards to the deck before printing.

## User story

As a host, I want to print exactly what my group needs, so that I do not waste paper or ink.

## Requirements (EARS)

- **IKI-39-R1** (Ubiquitous) The print page shall offer the options in the options table, each with the stated default.
- **IKI-39-R2** (Event-driven) When an option changes, the page shall update the on-screen preview and the total page count.
- **IKI-39-R3** (Event-driven) When the player count changes, the page shall set the number of blank cards to the allocation of IKI-19 for that many players, rounded up to whole sheets, and print one mat per player.
- **IKI-39-R4** (Optional feature) Where the host adds custom cards, the page shall accept text under the card text rules (IKI-5-R7) and print them as deck cards after the built-in deck.
- **IKI-39-R5** (Optional feature) Where the host has a saved solo game, the page shall offer to print the cards they wrote in it as custom cards.
- **IKI-39-R6** (Optional feature) Where the host is in a finished multiplayer match, the Scores screen shall offer "Print my Ikigai", printing their own diagram and chosen cards on one page (IKI-23-R5).
- **IKI-39-R7** (Event-driven) When the host chooses Print, the page shall open the browser's print dialog with only the selected printables, the chosen paper size, and no site navigation.
- **IKI-39-R8** (Ubiquitous) The page shall remember the host's last options on that device.
- **IKI-39-R9** (Unwanted behaviour) If the selected set exceeds 40 pages, then the page shall show the page count as a warning before printing.
- **IKI-39-R10** (Ubiquitous) The page shall show the note "Set scale to 100% or Actual size" beside the Print button.

### Options

| Option | Choices | Default |
|---|---|---|
| Paper size | A4, US Letter | From the browser's locale |
| Players | 1 to 16 | 4 |
| Tables | 1 to 4 | 1; suggested automatically for 9 or more players (IKI-40-R25) |
| Include | Deck cards, prompt cards, blank cards, play mats, score sheet, rules sheet | All |
| Deck size | Quick (14 deck, 6 prompts), Full (45 deck, 16 prompts); these are sizes of the printed deck, not of the solo game on screen (IKI-2-R2) | Full |
| Card backs | Off, on | Off |
| Mat size | Single page, large (four pages) | Single page |
| Vote tokens | Off, on | On |
| Ink | Colour, black and white | Colour |
| Custom cards | Free text list; from my solo game | None |

## Diagram

```mermaid
flowchart TD
  A([Open Print the game]) --> B["Load remembered options"]
  B --> C["Show options and live preview with page count"]
  C --> D{Host changes something}
  D -- "players" --> E["Recalculate blanks and mats"]
  D -- "custom cards" --> F["Validate text, add to deck"]
  D -- "other option" --> G["Apply"]
  E --> C
  F --> C
  G --> C
  C --> H{Print pressed}
  H --> I{More than 40 pages?}
  I -- yes --> J["Show page count warning, confirm"]
  I -- no --> K["Open browser print dialog with selected printables"]
  J --> K
  K --> L["Remember options"]
```

## Acceptance criteria

- Given default options, then the preview shows card sheets, 4 mats, a score sheet, a token sheet and the rules sheet, with the total page count (IKI-39-R1, IKI-39-R2).
- Given players changed from 4 to 6, then blank cards become 90 (6 players × 15), rounded up to 10 sheets, and 6 mats are listed (IKI-39-R3).
- Given three custom cards, then they appear after the built-in deck cards in the preview and in print (IKI-39-R4).
- Given a custom card of 120 characters, then it is refused with the 80-character message (IKI-39-R4).
- Given "black and white", then the preview shows no colour fills and all circles remain distinguishable (IKI-36-R6).
- Given Print is pressed, then the print dialog shows only the selected printables with no menus or buttons (IKI-39-R7).
- Given the page is reopened later, then the last options are restored (IKI-39-R8).

## Notes and open questions

- Blank-card arithmetic: each player writes (slots per other player × other players) cards, so the table needs players × that number of blanks; for 4 players, 4 × 12 = 48, which is 6 sheets of 9.
- "Save as PDF" in the browser's print dialog gives a file to share or send to a print shop.
- Built with slice 8 on 2026-11-28. The page is at `/print` and is reached from the home screen. It needs no server and no identity (IKI-35-R1, IKI-35-R4).
- The preview shows every page that will print, small, and the print is of those same pages. The browser's print dialog itself has not been looked at here, so the sixth acceptance criterion is still open.
- The options are kept in the browser's storage under `ikigai-print-v1` (IKI-39-R8). The number of tables is set to the suggested one whenever the number of players changes, and can then be changed by hand.
- The Scores screen's button for IKI-39-R6 is labelled "Print", as it has been since slice 4; a frozen test names it so.
- The print page is not in the screen gallery. The gallery lists the screens of the solo game and of the multiplayer phases (IKI-51-R10), and a frozen test fixes its two groups.
- Open question: translations of the printed set.
