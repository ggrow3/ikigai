# IKI-23: Reveal and final results

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | multiplayer |
| Component | Web client (Vue), Game server |
| Depends on | IKI-9, IKI-21, IKI-22 |

## Summary

After voting, each player's Ikigai diagram is revealed to the room in turn, showing who wrote each card and how it was voted. The leaderboard follows.

## User story

As a player, I want to see everyone's Ikigai and find out who wrote what, so that the game ends with a shared moment and something to keep.

## Requirements (EARS)

- **IKI-23-R1** (Event-driven) When Reveal starts, the server shall show the first player's board to every client, in seat order.
- **IKI-23-R2** (State-driven) While a board is revealed, every client shall show the subject's diagram using the solo diagram component (IKI-9), and each chosen card with its region, its votes in each category and, where the setting is on, its author.
- **IKI-23-R3** (Event-driven) When the host chooses Next, the server shall reveal the next board, or move to Scores after the last.
- **IKI-23-R4** (State-driven) While in Scores, every client shall show the leaderboard, the winners and the two awards (IKI-22).
- **IKI-23-R5** (State-driven) While in Scores, each client shall offer the player their own diagram to print or export, in the same format as a solo game (IKI-11).
- **IKI-23-R6** (Event-driven) When a player chooses "Save to my solo game", the client shall add their chosen cards to their solo game as cards with source `friend`.
- **IKI-23-R7** (Unwanted behaviour) If the host removes a card during Reveal, then the server shall remove it from the board for everyone and rescore (IKI-22-R3).
- **IKI-23-R8** (Unwanted behaviour) If the host is disconnected for more than 20 seconds during Reveal, then the server shall advance to the next board automatically every 20 seconds.

## Diagram

```mermaid
flowchart TD
  A([Reveal starts]) --> B["Show board of player in seat 1"]
  B --> C["Diagram, cards, regions, votes, authors if enabled"]
  C --> D{"Host presses Next, or host absent 20 s"}
  D --> E{More boards?}
  E -- yes --> F["Show next board"]
  F --> C
  E -- no --> G["Scores: leaderboard, winners, awards"]
  G --> H{Player choice}
  H -- Print or export --> I["Own diagram as in solo"]
  H -- "Save to my solo game" --> J["Add chosen cards as friend cards"]
  H -- "Host: Play again" --> K["Back to Lobby"]
```

## Acceptance criteria

- Given 4 players, then 4 boards are revealed in seat order, each on every device at the same time (IKI-23-R1, IKI-23-R3).
- Given "Show authors" is off, then no author is shown and no author id is sent (IKI-23-R2, IKI-25).
- Given a card with 2 funniest votes, then the reveal shows that count beside it (IKI-23-R2).
- Given a player saves to their solo game, then those cards appear in their solo results tagged "friend" (IKI-23-R6).
- Given the host removes a card at Reveal, then it disappears for everyone and the final leaderboard excludes its points (IKI-23-R7).
- Given the host's device goes offline during Reveal, then boards continue to advance (IKI-23-R8).

## Notes and open questions

- Reuses `IkigaiDiagram` and the results summary components unchanged.
- Open question: a shareable image of a diagram is a likely follow-up and is out of scope here.
