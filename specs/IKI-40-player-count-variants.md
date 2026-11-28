# IKI-40: Player-count variants

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 8 |
| Labels | multiplayer, game-design, print, domain |
| Component | Game server, Web client (Vue) |
| Depends on | IKI-14, IKI-19, IKI-20, IKI-21, IKI-22, IKI-24, IKI-38 |

## Summary

What the game does for every group size, from one person to a large party, online and at the table, and what happens when the number of players changes during a match. This ticket extends the 3 to 8 player rules of IKI-14 to IKI-23; where it differs from them, this ticket takes precedence.

## User story

As a host, I want the game to work whether two of us or fifteen of us turn up, and to cope when someone arrives late or leaves early, so that nobody is turned away and the game never stalls.

## Requirements (EARS)

### Choosing the variant

- **IKI-40-R1** (Event-driven) When the host starts a match, the server shall select the variant from the number of connected seated players using the variant table, and shall fix that variant for the whole match.
- **IKI-40-R2** (State-driven) While in the Lobby, every client shall show which variant the current player count gives and, in one sentence, how it differs from the standard game.
- **IKI-40-R3** (Ubiquitous) A room shall seat at most 16 players.
- **IKI-40-R4** (Unwanted behaviour) If a seventeenth player tries to join, then the server shall refuse with `RoomFull` and the client shall suggest creating a second room.
- **IKI-40-R5** (State-driven) While only one player is seated, the lobby shall offer "Play solo instead", which opens the solo game (IKI-1), and Start shall stay disabled.

### Duo, 2 players

- **IKI-40-R6** (Ubiquitous) In the Duo variant each player shall write 8 cards about the other, 2 for each circle.
- **IKI-40-R7** (Ubiquitous) In the Duo variant the game shall not hide authors, since each player knows who wrote their cards.
- **IKI-40-R8** (State-driven) While in Voting in the Duo variant, each player shall award one "funniest" and one "most accurate" star to cards on their own board, in place of the room vote.
- **IKI-40-R9** (Ubiquitous) In the Duo variant a star shall score as one vote under IKI-22.

### Standard, 3 to 8 players

- **IKI-40-R10** (Ubiquitous) In the Standard variant the rules of IKI-19 to IKI-23 shall apply unchanged, with the allocation in the variant table.

### Large group, 9 to 16 players

- **IKI-40-R11** (Ubiquitous) In the Large group variant each author shall write 3 cards about each of 4 assigned subjects, the subjects being the players in the next 4 seats in seat order, wrapping round.
- **IKI-40-R12** (Ubiquitous) In the Large group variant every subject shall therefore receive 12 cards from 4 different authors.
- **IKI-40-R13** (State-driven) While in Voting in the Large group variant, the client shall show all boards together as a gallery under one timer, and each player shall have 3 "funniest" and 3 "most accurate" votes to give across the gallery.
- **IKI-40-R14** (Ubiquitous) In the Large group variant a player shall give at most one vote of each category to any one board and none to a card they wrote.
- **IKI-40-R15** (Ubiquitous) In the Large group variant the default gallery voting time shall be 20 seconds per board, capped at 5 minutes.
- **IKI-40-R16** (State-driven) While in Reveal in the Large group variant, boards shall advance automatically every 15 seconds unless the host pauses, and the host may skip ahead.

### Numbers changing during play

- **IKI-40-R17** (Event-driven) When a player joins a room whose match has started, the server shall seat them as a spectator who can watch Voting, Reveal and Scores, and shall make them a player when the host chooses Play again.
- **IKI-40-R18** (Unwanted behaviour) If a player leaves or stays disconnected during Writing, then the cards they have already written shall stand, their empty slots shall be dropped, and cards written about them shall be kept in case they return.
- **IKI-40-R19** (Unwanted behaviour) If a player is absent when Building ends and has placed no cards, then the server shall skip their board in Voting and Reveal, and cards written about them shall score nothing.
- **IKI-40-R20** (Unwanted behaviour) If departures leave a subject with fewer than 4 cards in their hand, then the server shall set that subject's choice limit to their whole hand.
- **IKI-40-R21** (Unwanted behaviour) If the number of connected players falls to 2 during a Standard match, then the match shall continue under Standard rules with the remaining votes, and the variant shall not change.
- **IKI-40-R22** (Unwanted behaviour) If the number of connected players falls to 1 for more than 2 minutes, then the server shall end the match, show Scores from what has been played, and offer the remaining player "Save to my solo game" (IKI-23-R6).
- **IKI-40-R23** (Ubiquitous) Scores shall be comparable within a match only; the leaderboard shall also show each player's points per card they wrote, so that a player who wrote fewer cards after a late start or early exit is judged fairly.

### At the table

- **IKI-40-R24** (Ubiquitous) The rules sheet (IKI-38) shall include the variant table and the Duo and Large group rules in a "How many are playing?" box.
- **IKI-40-R25** (Ubiquitous) For 9 or more people in person, the rules sheet shall recommend splitting into tables of 4 to 6, each playing a Standard game, and shall give the Large group rules as the alternative for one big table.
- **IKI-40-R26** (Ubiquitous) The print options (IKI-39) shall accept 1 to 16 players and a number of tables, and shall print blank cards, mats and score sheets to match.

### Variant table

| Players | Variant | Cards per subject from each author | Authors per subject | Each writes | Each receives | Voting | Authors hidden |
|---|---|---|---|---|---|---|---|
| 1 | Solo (IKI-1) | — | — | own cards | — | none | — |
| 2 | Duo | 8 | 1 | 8 | 8 | stars on own board | no |
| 3 | Standard | 6 | 2 | 12 | 12 | board by board | yes |
| 4 | Standard | 4 | 3 | 12 | 12 | board by board | yes |
| 5 | Standard | 3 | 4 | 12 | 12 | board by board | yes |
| 6 | Standard | 3 | 5 | 15 | 15 | board by board | yes |
| 7 | Standard | 2 | 6 | 12 | 12 | board by board | yes |
| 8 | Standard | 2 | 7 | 14 | 14 | board by board | yes |
| 9 to 16 | Large group | 3 | 4 | 12 | 12 | gallery, 3 votes per category | yes |
| 17 or more | Split into rooms or tables | — | — | — | — | — | — |

### Approximate length with default timers

| Players | Writing | Building | Voting | Reveal | Total |
|---|---|---|---|---|---|
| 2 | 4 min | 3 min | 1 min | 2 min | about 10 min |
| 4 | 6 min | 3 min | 3 min | 4 min | about 16 min |
| 8 | 6 min | 3 min | 6 min | 8 min | about 23 min |
| 12 | 6 min | 3 min | 4 min | 3 min | about 16 min |
| 16 | 6 min | 3 min | 5 min | 4 min | about 18 min |

## Diagram

```mermaid
flowchart TD
  A([Host presses Start]) --> N{Connected players}
  N -- "1" --> S["Start disabled, offer Play solo instead"]
  N -- "2" --> D["Duo: 8 cards each, authors known,<br/>stars on own board"]
  N -- "3 to 8" --> T["Standard: allocation table,<br/>board by board voting"]
  N -- "9 to 16" --> L["Large group: write for next 4 seats,<br/>gallery voting, auto reveal"]
  N -- "17 or more" --> X["Not possible: room holds 16,<br/>create a second room"]
  D --> M([Match runs with that variant fixed])
  T --> M
  L --> M
```

```mermaid
stateDiagram-v2
  [*] --> InMatch: match started with N players
  InMatch --> InMatch: player leaves, work so far stands
  InMatch --> InMatch: late arrival seated as spectator
  InMatch --> InMatch: absent player returns, resumes seat
  InMatch --> BoardSkipped: absent at end of Building with no cards placed
  BoardSkipped --> InMatch: voting and reveal pass over that board
  InMatch --> EndedEarly: one player left for 2 minutes
  InMatch --> Scores: all phases complete
  EndedEarly --> Scores: scored from what was played
  Scores --> Lobby: Play again, spectators become players
  Lobby --> [*]
```

```mermaid
flowchart LR
  subgraph Ring["Large group of 9: who writes about whom"]
    P1["Seat 1"] --> P2["Seat 2"]
    P1 --> P3["Seat 3"]
    P1 --> P4["Seat 4"]
    P1 --> P5["Seat 5"]
    P6["Seat 6"] -.-> P7["Seat 7"]
    P6 -.-> P8["Seat 8"]
    P6 -.-> P9["Seat 9"]
    P6 -.-> P1
  end
```

## Acceptance criteria

- Given 2, 5, 8, 9 and 16 connected players, when the host starts, then the variants are Duo, Standard, Standard, Large group and Large group, and each author's slot count matches the variant table (IKI-40-R1, IKI-40-R6, IKI-40-R10, IKI-40-R11).
- Given 11 players, then every subject receives exactly 12 slots from exactly 4 authors, none of them themselves (IKI-40-R11, IKI-40-R12).
- Given a Duo match, then there is no room vote, each player awards two stars on their own board, and each star adds 2 points to the other player (IKI-40-R8, IKI-40-R9).
- Given a Large group match of 12, then Voting shows one gallery with a 4 minute timer and each player can cast at most 3 votes per category, never two of one category on the same board (IKI-40-R13, IKI-40-R14, IKI-40-R15).
- Given a player joins during Building, then they see a spectator screen and become a player after Play again (IKI-40-R17).
- Given a 4-player match where one player leaves during Writing after writing 5 cards, then those 5 cards are dealt, the leaver's board is skipped if they do not return, and the other three finish the match (IKI-40-R18, IKI-40-R19).
- Given a subject whose hand is 3 cards because two authors left, then they may choose all 3 (IKI-40-R20).
- Given a 3-player match that drops to 2 in Voting, then it finishes under Standard rules (IKI-40-R21).
- Given a 16-player room, then a seventeenth join is refused with the second-room suggestion (IKI-40-R3, IKI-40-R4).
- Given the print page set to 14 players and 3 tables, then it prints 14 mats, 3 score sheets and enough blank cards for tables of 5, 5 and 4 (IKI-40-R25, IKI-40-R26).

## Notes and open questions

- Why Duo drops hidden authors and the room vote: with two players there is nobody else who could have written a card, and nobody eligible to vote on it.
- Why Large group limits authors per subject: writing about everyone would mean 15 or more subjects each, and reading boards one by one would take over half an hour.
- Seat order for the Large group is shuffled at match start so that who writes about whom is not decided by joining order.
- `SlotAllocator` (IKI-34) implements the variant table as a pure function of player count and seat order.
- Built with slice 8 on 2026-11-28: every requirement here but IKI-40-R24 to IKI-40-R26, which belong to the printed sheets (IKI-38, IKI-39). Choices made where this ticket leaves room:
  - Duo voting (IKI-40-R8): both boards are open at once under one timer of the room's voting time. It ends as soon as both players have given both stars.
  - Large group votes (IKI-40-R13): a fourth vote of a category is not refused. It moves the player's earliest vote of that category, so that a player can change their mind without a separate "take back" control. The gallery ends early once every connected player has used every vote they can give.
  - The gallery's time (IKI-40-R15) is 20 seconds for each board with cards, 5 minutes at most. The room's "voting time for each board" setting does not apply to it.
  - Large group reveal (IKI-40-R16): after the last board the scores are shown by themselves too. While paused the host can still move on by hand, and the reveal stays paused.
  - A board is passed over (IKI-40-R19) only where its player was not connected when Building ended and had placed no card. A player who was there and chose nothing still has their empty board shown, as before.
  - The small-hand rule (IKI-40-R20) applies to any hand of fewer than 4 cards, whatever made it small.
  - Points for each card (IKI-40-R23) is the total divided by the cards the player wrote, to one decimal place. A player who wrote none is shown a dash.
- The writing screen of a Duo match does not promise hidden authors, and the building, voting and reveal screens name the author (IKI-40-R7).
- Demo mode still plays the Standard game only, with 3 to 8 players. The Duo and Large group screens are in the gallery with sample data (IKI-51-R10).
- One frozen test was changed with the owner's agreement: it said that two connected players cannot start a match, which was only true until this ticket was built.
- IKI-40-R24 to IKI-40-R26 were built with the printed sheets, also in slice 8: the "How many are playing?" box on the rules sheet, the advice to split 9 or more people into tables of 4 to 6, and print options for 1 to 16 players and 1 to 4 tables.
- Open question: should a team mode exist for very large groups, with tables competing?
- Open question: in Duo, would a co-operative goal (find one shared Ikigai) be preferred to scoring?
