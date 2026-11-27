# IKI-16: Hub message contract

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | multiplayer, contract |
| Component | Game server, Web client (Vue) |
| Depends on | IKI-15, IKI-34 |

## Summary

The complete list of messages between client and server on the match hub, with their payloads. Client and server are built against this contract.

## User story

As a developer on either side of the hub, I want a fixed contract, so that I can build and test without waiting for the other side.

## Requirements (EARS)

- **IKI-16-R1** (Ubiquitous) The hub shall accept exactly the client-to-server commands in the table below.
- **IKI-16-R2** (Ubiquitous) The hub shall send exactly the server-to-client events in the table below.
- **IKI-16-R3** (Event-driven) When a command succeeds, the hub shall return a result with `ok: true` to the caller.
- **IKI-16-R4** (Unwanted behaviour) If a command breaks a rule, then the hub shall return `ok: false` with an error code and a readable message, and shall send no event.
- **IKI-16-R5** (Event-driven) When a client connects or reconnects to a room, the hub shall send that client a full `RoomSnapshot` filtered to what that player may see.
- **IKI-16-R6** (Ubiquitous) Every room event shall carry the room's version number, increasing by one per accepted command.
- **IKI-16-R7** (Unwanted behaviour) If a client receives an event whose version is not one more than the last it applied, then the client shall request a fresh `RoomSnapshot`.
- **IKI-16-R8** (Ubiquitous) The contract shall be defined once as TypeScript types generated from the server's types, and the build shall fail if they differ.

### Client to server

| Command | Payload | Allowed in | Caller |
|---|---|---|---|
| `CreateRoom` | displayName | no room | anyone |
| `JoinRoom` | roomCode, displayName | any; spectator once a match has started | anyone |
| `Rejoin` | roomCode | any | seated player |
| `LeaveRoom` | — | any | seated player |
| `UpdateSettings` | settings | Lobby | host |
| `RemovePlayer` | playerId | Lobby | host |
| `StartMatch` | — | Lobby | host |
| `SaveSlot` | slotId, text | Writing | slot's author |
| `SetReady` | ready | Writing | seated player |
| `PlaceCard` | cardId, circles | Building | card's subject |
| `SubmitBoard` | — | Building | seated player |
| `CastVote` | subjectId, category, cardId | Voting | seated player |
| `NextReveal` | — | Reveal | host |
| `RemoveCard` | cardId | Voting, Reveal | host |
| `PlayAgain` | — | Scores | host |

### Server to client

| Event | Sent to | Payload |
|---|---|---|
| `RoomSnapshot` | one player | whole visible room state |
| `PlayerJoined`, `PlayerLeft`, `PlayerConnectionChanged` | room | player summary |
| `HostChanged` | room | playerId |
| `SettingsChanged` | room | settings |
| `PhaseChanged` | room | phase, deadline in UTC |
| `SlotsAssigned` | one player | that author's writing slots |
| `ProgressChanged` | room | per player: done count, ready flag |
| `HandDealt` | one player | cards written about them, no authors |
| `VotingBoardShown` | room | subject, chosen cards, deadline |
| `VoteProgressChanged` | room | number of votes in |
| `BoardRevealed` | room | subject, cards with regions, authors, votes |
| `CardRemoved` | room | cardId |
| `ScoresPublished` | room | leaderboard and awards |
| `RoomClosed` | room | reason |

### Error codes

`RoomNotFound`, `RoomFull`, `NameTaken`, `NameInvalid`, `NotHost`, `WrongPhase`, `NotYourSlot`, `NotYourCard`, `TextInvalid`, `CircleInvalid`, `ChoiceLimitReached`, `OwnCardVote`, `CardNotOnBoard`, `TooFewPlayers`, `RateLimited`.

## Diagram

```mermaid
classDiagram
  class CommandResult {
    +bool ok
    +string errorCode
    +string message
  }
  class RoomSnapshot {
    +string roomCode
    +int version
    +Phase phase
    +datetime deadline
    +string hostId
    +Settings settings
    +PlayerSummary[] players
    +SlotDto[] mySlots
    +CardDto[] myHand
    +BoardDto[] boards
  }
  class PlayerSummary {
    +string playerId
    +string displayName
    +int seat
    +bool connected
    +bool ready
    +bool spectator
    +int score
  }
  class SlotDto {
    +string slotId
    +string subjectId
    +Circle circle
    +string text
  }
  class CardDto {
    +string cardId
    +string text
    +Circle suggestedCircle
    +Circle[] circles
    +string authorId
  }
  class BoardDto {
    +string subjectId
    +CardDto[] cards
    +bool submitted
  }
  class Phase {
    <<enumeration>>
    Lobby
    Writing
    Building
    Voting
    Reveal
    Scores
  }
  RoomSnapshot "1" *-- "1..16" PlayerSummary
  RoomSnapshot "1" *-- "0..*" SlotDto
  RoomSnapshot "1" *-- "0..*" CardDto
  RoomSnapshot "1" *-- "0..16" BoardDto
  BoardDto "1" *-- "0..*" CardDto
  RoomSnapshot --> Phase
```

## Acceptance criteria

- Given a non-host calls `StartMatch`, then the result is `ok: false` with `NotHost` and no event is sent (IKI-16-R4).
- Given `PlaceCard` during Writing, then the result is `WrongPhase` (IKI-16-R1, IKI-16-R4).
- Given a player reconnects during Building, then their `RoomSnapshot` includes `myHand` and no other player's hand (IKI-16-R5).
- Given `authorId` on a `CardDto`, then it is empty in every message before Reveal (IKI-25).
- Given a client misses an event, then it detects the version gap and recovers with a snapshot (IKI-16-R6, IKI-16-R7).
- Given a server type is changed without regenerating client types, then the build fails (IKI-16-R8).

## Notes and open questions

- Where a command could be refused for more than one reason, the reasons are checked in this order and the first that applies is returned: `RateLimited`, `RoomNotFound`, `NotHost`, `WrongPhase`, ownership (`NotYourSlot`, `NotYourCard`), input validity (`TextInvalid`, `CircleInvalid`, `NameInvalid`, `CardNotOnBoard`), then rule limits (`NameTaken`, `RoomFull`, `TooFewPlayers`, `ChoiceLimitReached`, `OwnCardVote`). Per-command decision tables are formalised in IKI-46.
- Data transfer types here are separate from the domain classes in IKI-34; the application layer maps between them.
- Out of scope: versioning the contract across deployed releases; client and server ship together.
