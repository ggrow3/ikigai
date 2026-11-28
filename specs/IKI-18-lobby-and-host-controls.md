# IKI-18: Lobby and host controls

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | multiplayer |
| Component | Web client (Vue), Game server |
| Depends on | IKI-17 |

## Summary

The lobby shows who has joined. The host adjusts settings, removes players if needed, and starts the match.

## User story

As a host, I want to see who is in and start when everyone is ready, so that nobody is left out and the game is set up the way we want.

## Requirements (EARS)

- **IKI-18-R1** (State-driven) While in the Lobby, every client shall show the room code, the list of players with the host marked, and each player's connection status.
- **IKI-18-R2** (State-driven) While in the Lobby, the host's client shall show the match settings from IKI-14 as editable and every other client shall show them read-only.
- **IKI-18-R3** (Event-driven) When the host changes a setting within its allowed range, the server shall store it and notify the room.
- **IKI-18-R4** (State-driven) While fewer than 2 players are connected, the host's Start button shall be disabled with the text "Need at least 2 players", and the lobby shall show which variant the current count gives (IKI-40-R2).
- **IKI-18-R5** (Event-driven) When the host starts the match with 2 to 16 connected players, the server shall select the variant (IKI-40-R1), lock the player list, assign writing slots (IKI-19) and move to Writing.
- **IKI-18-R6** (Event-driven) When the host removes a player, the server shall unseat that player, close their connection to the room, and notify the room.
- **IKI-18-R7** (Event-driven) When the host leaves or stays disconnected beyond the grace period, the server shall make the longest-seated connected player the host and notify the room.
- **IKI-18-R8** (Event-driven) When the lobby shows a player count, the client shall also show how many cards each player will write and receive (IKI-19).

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Waiting: host creates room
  Waiting --> Waiting: player joins, leaves or is removed
  Waiting --> Startable: 2 or more connected
  Startable --> Waiting: fewer than 2 connected
  Startable --> Startable: join, leave or settings change
  Startable --> Writing: host starts
  Waiting --> Closed: last player leaves
  Startable --> Closed: room expires
  Writing --> [*]
  Closed --> [*]
```

## Acceptance criteria

- Given 1 player in the lobby, then Start is disabled with the stated text; when a second joins, Start is enabled and the lobby names the Duo variant (IKI-18-R4).
- Given a non-host client, then settings are visible but not editable, and a forged `UpdateSettings` is refused with `NotHost` (IKI-18-R2).
- Given the host removes "Sam", then Sam sees "You were removed from the room" and the others see Sam leave (IKI-18-R6).
- Given the host closes their browser and does not return within the grace period, then the next longest-seated player becomes host (IKI-18-R7).
- Given 5 players, then the lobby reads "Everyone writes 12 cards and receives 12" (IKI-18-R8).

## Notes and open questions

- A removed player may rejoin with the code; there is no ban list.
- The grace period of IKI-18-R7 is 60 seconds. In the Lobby a host gone that long is unseated like any other player (IKI-24-R7); during a match they keep their seat and only the role moves. While nobody else is connected the role stays where it is.
- Open question: should guests have a "ready" indicator in the lobby?
- Where the host turns on Introductions, the lobby also shows each player the introduction questions and, for every player, how many they have answered (IKI-57-R4, IKI-57-R8). Start does not wait for the answers (IKI-57-R13).
