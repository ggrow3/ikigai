# IKI-17: Create and join a room

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | multiplayer |
| Component | Web client (Vue), Game server |
| Depends on | IKI-16, IKI-33 |

## Summary

One player creates a room and shares its code or link. Others join with the code and a display name.

## User story

As a player, I want to get my friends into the same game with a short code, so that we can start in under a minute.

## Requirements (EARS)

- **IKI-17-R1** (Event-driven) When a player creates a room, the server shall generate a unique 5-character room code from the letters and digits `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, seat that player as host, and return the code.
- **IKI-17-R2** (Event-driven) When a room is created, the client shall show the room code, a shareable link of the form `/room/CODE`, and a button that copies the link.
- **IKI-17-R3** (Event-driven) When a player opens a room link or enters a room code, the client shall ask for a display name and then send the join request.
- **IKI-17-R4** (Ubiquitous) The server shall accept display names of 1 to 20 characters after trimming, unique within the room regardless of letter case.
- **IKI-17-R5** (Event-driven) When a join request is valid and the room is in the Lobby with fewer than 16 players, the server shall seat the player and notify the room (IKI-40-R3).
- **IKI-17-R6** (Unwanted behaviour) If the room code does not exist, the room is full, or the name is taken or invalid, then the server shall refuse the join with the matching error code and the client shall explain it in plain words.
- **IKI-17-R7** (Unwanted behaviour) If one device makes more than 10 failed join attempts in a minute, then the server shall refuse further attempts from it for one minute.
- **IKI-17-R8** (Ubiquitous) The client shall accept room codes typed in lower case and with surrounding spaces.

## Diagram

```mermaid
sequenceDiagram
  actor H as Host
  actor G as Guest
  participant S as Game server
  participant D as NoSQL store
  H->>S: CreateRoom with display name
  S->>S: Generate unused room code
  S->>D: Save room in Lobby
  S-->>H: Room code and snapshot
  H->>G: Shares code or link outside the game
  G->>S: JoinRoom with code and display name
  alt Valid
    S->>D: Save room with new player
    S-->>G: Snapshot
    S-->>H: PlayerJoined
  else Refused
    S-->>G: Error code and message
  end
```

## Acceptance criteria

- Given 1,000 created rooms, then every code is 5 characters from the allowed set and no two live rooms share a code (IKI-17-R1).
- Given the code `K7QXM`, when a guest types ` k7qxm `, then they reach the name step for that room (IKI-17-R8).
- Given a room containing "Sam", when a guest tries "sam", then the join is refused with `NameTaken` (IKI-17-R4, IKI-17-R6).
- Given a room with 16 players, then a seventeenth is refused with `RoomFull` (IKI-17-R6).
- Given a match in Writing, when a new player joins, then they are seated as a spectator until the next match (IKI-40-R17).
- Given 11 wrong codes from one device within a minute, then the eleventh is refused with `RateLimited` (IKI-17-R7).

## Notes and open questions

- The code alphabet leaves out 0, O, 1 and I to avoid misreading.
- The player's anonymous identity (IKI-33) is what ties a device to its seat for rejoining (IKI-24).
- Open question: should the lobby show a QR code of the link?
