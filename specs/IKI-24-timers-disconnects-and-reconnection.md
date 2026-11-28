# IKI-24: Timers, disconnects and reconnection

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 8 |
| Labels | multiplayer, resilience |
| Component | Web client (Vue), Game server |
| Depends on | IKI-15, IKI-16, IKI-33 |

## Summary

Phones lock, tabs reload and wifi drops. A player who loses their connection keeps their seat for a grace period and resumes exactly where they were. Phase timers are owned by the server.

## User story

As a player whose phone screen locked for a moment, I want to come straight back into the game, so that a brief drop does not ruin the match for me or the group.

## Requirements (EARS)

- **IKI-24-R1** (Ubiquitous) The server shall store each phase's deadline as a UTC time in the room document and shall be the only judge of whether it has passed.
- **IKI-24-R2** (State-driven) While a phase has a deadline, each client shall show a countdown computed from the deadline and the server time offset measured at connection.
- **IKI-24-R3** (Event-driven) When a deadline passes, the server shall advance the phase within 2 seconds, on whichever server instance notices first, and exactly once.
- **IKI-24-R4** (Event-driven) When a seated player's connection closes, the server shall mark the player disconnected, keep their seat, and notify the room.
- **IKI-24-R5** (Event-driven) When a disconnected player's device reconnects with the same player identity, the server shall mark the player connected and send a full snapshot (IKI-16-R5).
- **IKI-24-R6** (State-driven) While a player is disconnected, the server shall not wait for that player when deciding whether everyone has finished a phase.
- **IKI-24-R7** (Unwanted behaviour) If a player stays disconnected for more than 60 seconds in the Lobby, then the server shall unseat them.
- **IKI-24-R8** (Unwanted behaviour) If a player stays disconnected during a match, then the server shall keep their seat until the match ends, and their work so far shall stand.
- **IKI-24-R9** (Unwanted behaviour) If fewer than 2 players are connected for more than 2 minutes during a match, then the server shall end the match as described in IKI-40-R22 and close the room once the remaining player leaves.
- **IKI-24-R10** (State-driven) While the client is reconnecting, it shall show a "Reconnecting" banner, disable inputs that send commands, and keep any text the player has typed.
- **IKI-24-R11** (Ubiquitous) The server shall delete a room 24 hours after its last activity (IKI-32).
- **IKI-24-R12** (Unwanted behaviour) If the same player identity connects from a second tab, then the server shall move the seat to the newest connection and tell the older tab it has been replaced.

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Connected: joins room
  Connected --> Disconnected: connection closes
  Disconnected --> Connected: reconnects with same identity
  Disconnected --> Unseated: 60 s in Lobby
  Disconnected --> SeatHeld: match in progress
  SeatHeld --> Connected: reconnects before match ends
  SeatHeld --> [*]: match ends or room closes
  Connected --> Replaced: same identity opens another tab
  Replaced --> [*]
  Unseated --> [*]
```

```mermaid
sequenceDiagram
  participant C as Vue client
  participant S as Game server
  participant D as NoSQL store
  participant O as Other players in the room
  C--xS: Connection lost
  S->>S: OnDisconnected
  S->>D: Mark player disconnected
  S-->>O: PlayerConnectionChanged
  Note over C: Automatic reconnect with backoff
  C->>S: Negotiate
  C->>S: Open WebSocket
  C->>S: Rejoin with room code
  S->>D: Load room, mark connected
  S-->>C: RoomSnapshot for this player
  S-->>O: PlayerConnectionChanged
```

## Acceptance criteria

- Given a device clock set 5 minutes fast, then its countdown matches other devices to within 1 second (IKI-24-R2).
- Given Azure SignalR Service turned on and two server instances (IKI-15-R13), when a Writing deadline passes, then Building starts once and each client receives one `PhaseChanged` (IKI-24-R3).
- Given a player locks their phone for 30 seconds in Writing, when they return, then their slots and typed text are as they left them (IKI-24-R5, IKI-24-R10).
- Given 4 players in Writing with one disconnected, when the other 3 are ready, then Building starts (IKI-24-R6).
- Given a player disconnected through Building, then the cards they had placed form their board and their written cards still score (IKI-24-R8).
- Given a player opens the room in a second tab, then the first tab shows "This game is open in another tab" and stops sending commands (IKI-24-R12).

## Notes and open questions

- Deadlines are checked by a background service on each instance; the room document's version check (IKI-32) makes the advance happen exactly once.
- Host handover on disconnect is specified in IKI-18-R7.
- The room document keeps when each player's connection went, and since when fewer than 2 players have been connected, so the grace periods of IKI-24-R7 and IKI-24-R9 survive a restart. The same background service that checks deadlines checks them.
- While one server instance holds every connection (IKI-15-R8), a server that starts again marks every player of every stored room as disconnected, and the grace periods run from then. Players are marked connected as their clients reconnect.
- A match ended under IKI-24-R9 sends each player a fresh `RoomSnapshot`, because its boards were never revealed one at a time.
- The older tab of IKI-24-R12 is told with the `ConnectionReplaced` event (IKI-16). Reloading it takes the seat back.
- How a match carries on when the number of players changes is specified in IKI-40-R17 to IKI-40-R23.
