# IKI-38: In-person rules sheet

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-35 |
| Status | To Do |
| Priority | Medium |
| Story points | 3 |
| Labels | print, tabletop, game-design |
| Component | Web client (Vue) |
| Depends on | IKI-14, IKI-19, IKI-20, IKI-21, IKI-22 |

## Summary

A one-sheet rulebook, printed double-sided, that adapts the multiplayer rules for a table: handwritten cards, hands shuffled to hide authors, votes by token, scores on paper. It also includes a solo variant.

## User story

As a host, I want rules I can read aloud in two minutes, so that a group that has never seen the game can start playing.

## Requirements (EARS)

- **IKI-38-R1** (Ubiquitous) The rules sheet shall fit on two sides of one A4 or US Letter page in type no smaller than 10 point.
- **IKI-38-R2** (Ubiquitous) The rules sheet shall list what is needed: the printed cards, one mat per player, the score sheet, a pen each, and a timer.
- **IKI-38-R3** (Ubiquitous) The rules sheet shall describe the standard group game for 3 to 8 players in the steps of the tabletop rules table, with the other group sizes in a box as required by IKI-40-R24.
- **IKI-38-R4** (Ubiquitous) The rules sheet shall state how many blank cards each player takes per other player, using the allocation of IKI-19.
- **IKI-38-R5** (Ubiquitous) The rules sheet shall state the scoring of IKI-22 with one worked example.
- **IKI-38-R6** (Ubiquitous) The rules sheet shall describe a solo variant using the deck and prompt cards, matching the solo game of IKI-1.
- **IKI-38-R7** (Ubiquitous) The rules sheet shall include a key naming each region and its meaning (IKI-8).
- **IKI-38-R8** (Ubiquitous) The rules sheet shall include a short note on tone: cards should be kind or funny, never cruel, and anyone may set aside a card about themselves without explaining.
- **IKI-38-R9** (Ubiquitous) The wording of rules shared with the online game shall be taken from the same messages module (IKI-30-R6) so the two cannot drift apart.

### Tabletop rules

| Step | Online phase | At the table |
|---|---|---|
| 1. Set up | Lobby | Each player takes a mat and writes their name. Deal blank cards: for each other player, take the number in the table, spread across the four circles. |
| 2. Write | Writing | Everyone writes one statement per blank card about the named person, and initials the back lightly in pencil. About 6 minutes. |
| 3. Deliver | Dealing hands | Pass each card face down to the person it is about. Each player shuffles their pile without looking at the backs. |
| 4. Build | Building | Each player reads their pile, keeps the half they like most, and places each kept card on their mat, ticking every circle it fits. Set the rest aside face down. About 3 minutes. |
| 5. Vote | Voting | One player at a time reads their kept cards aloud. Everyone places a Funniest token and a Most accurate token on a card they did not write. Note the tokens on the score sheet, then take them back. |
| 6. Reveal | Reveal | Turn the kept cards over to show who wrote them. Each player reads out their Ikigai, or their fullest overlap. |
| 7. Score | Scores | Authors score 1 per circle ticked on each of their kept cards and 2 per token. Highest total wins. |

## Diagram

```mermaid
stateDiagram-v2
  [*] --> SetUp: mats, pens, blank cards dealt
  SetUp --> Write: timer starts
  Write --> Deliver: time up or all done
  Deliver --> Build: piles shuffled face down
  Build --> Vote: everyone has kept about half
  Vote --> Vote: next player reads their cards
  Vote --> Reveal: last player voted on
  Reveal --> Score: authors shown
  Score --> [*]: winner declared
  Score --> SetUp: play again with fresh blanks
```

## Acceptance criteria

- Given the printed sheet, then it is one page double-sided and the smallest type is at least 10 point (IKI-38-R1).
- Given 4 players reading only the sheet, then they can complete steps 1 to 7 without asking how (IKI-38-R3, IKI-35-R5).
- Given 5 players, then the sheet tells each to take 3 blank cards per other player (IKI-38-R4).
- Given the scoring section, then its example totals match IKI-22's worked example (IKI-38-R5).
- Given a rule's wording is changed in the messages module, then both the online help and the printed sheet change (IKI-38-R9).

## Notes and open questions

- Pencil initials on the back keep authors hidden during play while still allowing the reveal.
- Built with slice 8 on 2026-11-28. The sheet is two pages in 10 point type with room to spare on both paper sizes.
- For IKI-38-R9 the sheet takes from the messages module the names of the circles, the names and notes of the regions, the column names of the scores, the names of the two votes, and the sentences that say what the Duo and Large group games are. Its numbers of blank cards come from the same allocation the online game uses. There is no online help page yet for the steps themselves to be shared with; they are written once, for the sheet.
- The "How to play" page (IKI-61) shows this sheet's seven steps from the same messages, so the page and the sheet cannot drift apart (IKI-38-R9, IKI-61-R7).
- The sheet says how many blank cards to take for the number of players at the first table, and gives the whole table for 3 to 8 players.
- Open question: a facilitator's guide for workshops and classrooms is a likely follow-up.
