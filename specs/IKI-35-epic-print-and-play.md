# IKI-35: Print-and-play edition

| Field | Value |
|---|---|
| Type | Epic |
| Epic | — |
| Status | To Do |
| Priority | Medium |
| Story points | Sum of children |
| Labels | print, tabletop |
| Component | Web client (Vue) |
| Depends on | IKI-29, IKI-8 |

## Summary

Everything needed to play Ikigai in person can be printed from the web application on a home printer: the cards, a play mat with the four circles, a score sheet and a rules sheet. Players cut out the cards and play around a table with no devices.

## User story

As someone hosting a games night, a workshop or a class, I want to print the game and play it face to face, so that we can play without screens.

## Requirements (EARS)

- **IKI-35-R1** (Ubiquitous) The application shall offer a "Print the game" page reachable from the home screen without an account.
- **IKI-35-R2** (Ubiquitous) The print-and-play set shall consist of card sheets (IKI-36), a play mat and score sheet (IKI-37) and a rules sheet (IKI-38).
- **IKI-35-R3** (Ubiquitous) Every printable shall fit A4 and US Letter paper and be usable when printed in black and white.
- **IKI-35-R4** (Ubiquitous) Printing shall use the browser's own print function, including its "Save as PDF" option, with no server-side document generation.
- **IKI-35-R5** (Ubiquitous) The printed game shall be playable from the rules sheet alone, without visiting the website.
- **IKI-35-R6** (Optional feature) Where the player chooses options before printing, the application shall apply them to the printed set (IKI-39).

## Diagram

```mermaid
flowchart LR
  Home["Home"] --> Print["Print the game page<br/>IKI-39 options"]
  Print --> Cards["Card sheets<br/>IKI-36"]
  Print --> Mat["Play mat and score sheet<br/>IKI-37"]
  Print --> Rules["Rules sheet<br/>IKI-38"]
  Cards --> Printer(["Browser print or Save as PDF"])
  Mat --> Printer
  Rules --> Printer
  Printer --> Cut["Cut out cards"]
  Cut --> Table(["Play in person"])
```

## Acceptance criteria

- Given a home printer and scissors, when a person prints the default set and follows the rules sheet, then a group of 4 can complete a game with no device (IKI-35-R2, IKI-35-R5).
- Given a black-and-white printer, then every circle can still be told apart on cards and mat (IKI-35-R3).
- Given the print page, then no request is made to the server to build a document (IKI-35-R4).
- All child stories IKI-36 to IKI-39 are Done.

## Notes and open questions

- Children: IKI-36, IKI-37, IKI-38, IKI-39.
- Out of scope: ordering professionally printed decks; that would need print-shop files with bleed and is a possible follow-up.
