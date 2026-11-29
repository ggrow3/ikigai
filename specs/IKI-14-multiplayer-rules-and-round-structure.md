# IKI-14: Multiplayer rules and round structure

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Highest |
| Story points | 5 |
| Labels | multiplayer, game-design, domain |
| Component | Game server |
| Depends on | IKI-8, IKI-34 |

## Summary

The rulebook for a multiplayer match: its phases, what ends each phase, and the settings a host can change. Later tickets specify each phase in detail.

## User story

As a player, I want clear, predictable rounds, so that I always know what I am meant to be doing and what happens next.

## Requirements (EARS)

- **IKI-14-R1** (Ubiquitous) A match shall move through the phases Lobby, Writing, Building, Voting, Reveal and Scores, in that order, and shall never move backwards; only "Play again" (IKI-14-R9) returns the room to the Lobby, which begins a new match.
- **IKI-14-R2** (State-driven) While in Writing, each player shall write cards about each other player (IKI-19).
- **IKI-14-R3** (State-driven) While in Building, each player shall choose the cards they like most from those written about them and place them in their circles (IKI-20).
- **IKI-14-R4** (State-driven) While in Voting, players shall vote for the funniest and the most accurate chosen card on each player's board (IKI-21).
- **IKI-14-R5** (Event-driven) When every connected player has finished the current timed phase, the server shall advance to the next phase without waiting for the timer.
- **IKI-14-R6** (Event-driven) When a phase timer reaches zero, the server shall advance to the next phase using whatever each player has submitted so far.
- **IKI-14-R7** (Ubiquitous) The server shall score a match as defined in IKI-22 and declare the player or players with the highest total the winner.
- **IKI-14-R8** (Optional feature) Where the host changes a setting in the lobby, the server shall apply it to the next match only within the limits in the settings table.
- **IKI-14-R9** (Event-driven) When the host chooses "Play again" on the Scores phase, the server shall return the same players to the Lobby with scores cleared.

### Settings

| Setting | Default | Allowed |
|---|---|---|
| Writing time | 6 minutes | 3 to 10 minutes |
| Building time | 3 minutes | 2 to 5 minutes |
| Voting time per board | 45 seconds (20 seconds in the Large group variant, IKI-40-R15) | 20 to 90 seconds |
| Cards a player may choose | Half their hand, rounded up (their whole hand where IKI-40-R20 applies) | A quarter of the hand up to all of it |
| Show authors at Reveal | On | On or off |
| Introductions (IKI-57) | Off | On or off |
| Anti-ikigai (IKI-60) | Off | On or off |

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Lobby: room created
  Lobby --> Writing: host starts with 2 to 16 players
  Writing --> Building: all ready or timer ends
  Building --> Voting: all boards submitted or timer ends
  Voting --> Voting: next player's board
  Voting --> Reveal: last board voted
  Reveal --> Reveal: next player's diagram
  Reveal --> Scores: last diagram shown
  Scores --> Lobby: host chooses Play again
  Scores --> [*]: room closes
  Lobby --> [*]: room closes
```

## Acceptance criteria

- Given a match in Building, then no request can return it to Writing (IKI-14-R1).
- Given four players in Writing with 4 minutes left, when the fourth marks ready, then Building starts at once (IKI-14-R5).
- Given the Writing timer ends with one player's slots half filled, then Building starts and only the filled slots become cards (IKI-14-R6).
- Given the host sets Writing time to 12 minutes, then the request is rejected and the setting stays in range (IKI-14-R8).
- Given Scores is showing, when the host chooses Play again, then all players are in the Lobby with zero scores (IKI-14-R9).

## Notes and open questions

Assumptions made where the brief was open. Each can be changed here without touching other tickets, except where noted.

1. The standard game is for 3 to 8 players; three is the minimum for a player not to know who wrote a card about them. Other group sizes, and numbers changing mid-match, are covered by IKI-40.
2. Players may choose only about half the cards written about them, so that choosing expresses a preference. Changing this affects IKI-20 and IKI-22.
3. Both "funniest" and "most accurate" votes are cast, one of each per board, and the player whose board it is also votes. Affects IKI-21.
4. One match is one pass through the phases. Should a game be several matches with a running total?
5. Should a player also be able to add cards of their own to their board, as in the solo game?
6. Introductions (IKI-57) are answered in the Lobby and are not a phase, so IKI-14-R1 stands as written.
