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
- **IKI-16-R6** (Ubiquitous) Every room event shall carry the room's version number, which increases by one per accepted command, and all events sent for one command shall carry the same version.
- **IKI-16-R7** (Unwanted behaviour) If a client receives an event whose version is more than one above the last it applied, then the client shall request a fresh `RoomSnapshot`.
- **IKI-16-R8** (Ubiquitous) The contract shall be defined once as TypeScript types generated from the server's types, and the build shall fail if they differ.
- **IKI-16-R9** (Event-driven) When a client receives an event whose version is the last it applied or one above it, the client shall apply the event.
- **IKI-16-R10** (Unwanted behaviour) If a client receives an event whose version is below the last it applied, then the client shall ignore the event.

### Client to server

| Command | Payload | Allowed in | Caller |
|---|---|---|---|
| `CreateRoom` | displayName | no room | anyone |
| `JoinRoom` | roomCode, displayName | any; spectator once a match has started | anyone |
| `Rejoin` | roomCode | any | seated player |
| `LeaveRoom` | — | any | seated player |
| `UpdateSettings` | settings | Lobby | host |
| `RemovePlayer` | playerId | Lobby | host |
| `SaveIntroduction` | questionId, text | Lobby, with Introductions on | seated player |
| `StartMatch` | — | Lobby | host |
| `SaveSlot` | slotId, text | Writing | slot's author |
| `SetReady` | ready | Writing | seated player |
| `PlaceCard` | cardId, circles | Building | card's subject |
| `SubmitBoard` | — | Building | seated player |
| `CastVote` | subjectId, category, cardId | Voting | seated player |
| `NextReveal` | — | Reveal | host |
| `SetRevealPaused` | paused | Reveal, Large group variant only | host |
| `RemoveCard` | cardId | Voting, Reveal | host |
| `PlayAgain` | — | Scores | host |

### Server to client

| Event | Sent to | Payload |
|---|---|---|
| `RoomSnapshot` | one player | whole visible room state, as in the diagram |
| `PlayerJoined`, `PlayerLeft`, `PlayerConnectionChanged` | room | player summary |
| `HostChanged` | room | playerId |
| `SettingsChanged` | room | settings |
| `IntroductionChanged` | room | the room's introduction questions; per player: number of questions answered |
| `IntroductionsShown` | one player | the introduction answers of the subjects of that author's slots |
| `PhaseChanged` | room | phase, deadline in UTC, variant of the match |
| `SlotsAssigned` | one player | that author's writing slots |
| `ProgressChanged` | room | per player: done count, total, ready flag |
| `HandDealt` | one player | cards written about them, no authors; their choice limit |
| `VotingBoardShown` | room | the voting board, as each player may see it; deadline |
| `VotingGalleryShown` | one player | every board of a large group, with that player's own votes; votes left; deadline |
| `VoteProgressChanged` | room | number of players who have finished voting |
| `BoardRevealed` | room | the revealed board: subject, cards with circles, authors, votes; deadline in a large group |
| `RevealPauseChanged` | room | paused, deadline |
| `CardRemoved` | room | cardId |
| `ScoresPublished` | room | leaderboard and awards |
| `RoomClosed` | room | reason |
| `ConnectionReplaced` | one connection | roomCode |

### Error codes

`RoomNotFound`, `RoomFull`, `NameTaken`, `NameInvalid`, `NotHost`, `WrongPhase`, `NotYourSlot`, `NotYourCard`, `TextInvalid`, `CircleInvalid`, `ChoiceLimitReached`, `OwnCardVote`, `CardNotOnBoard`, `TooFewPlayers`, `RateLimited`, `TryAgain`, `IntroductionsOff`.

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
    +string viewerId
    +Settings settings
    +PlayerSummary[] players
    +ProgressDto[] progress
    +SlotDto[] mySlots
    +CardDto[] myHand
    +int choiceLimit
    +BoardDto[] boards
    +VotingBoardDto voting
    +RevealedBoardDto reveal
    +ScoresDto scores
    +datetime serverTime
    +string variant
    +VotingBoardDto[] gallery
    +VotesLeftDto votesLeft
    +bool revealPaused
    +IntroductionDto introduction
  }
  class IntroductionDto {
    +QuestionDto[] questions
    +AnsweredDto[] answered
    +AnswerDto[] myAnswers
    +AnswerDto[] subjectAnswers
  }
  class QuestionDto {
    +string questionId
    +string kind
    +string text
  }
  class AnsweredDto {
    +string playerId
    +int answered
  }
  class AnswerDto {
    +string playerId
    +string questionId
    +string text
  }
  class Settings {
    +int writingMinutes
    +int buildingMinutes
    +int votingSeconds
    +int choicePercent
    +bool showAuthors
    +bool introductions
  }
  class ProgressDto {
    +string playerId
    +int done
    +int total
    +bool ready
  }
  class VotingBoardDto {
    +string subjectId
    +CardDto[] cards
    +int boardNumber
    +int boardCount
    +int votersDone
    +int votersExpected
    +string myFunniestVote
    +string myAccurateVote
    +string[] myCardIds
  }
  class RevealedBoardDto {
    +string subjectId
    +RevealedCardDto[] cards
    +int boardNumber
    +int boardCount
  }
  class RevealedCardDto {
    +int funniestVotes
    +int accurateVotes
  }
  class ScoresDto {
    +ScoreRowDto[] leaderboard
    +AwardDto[] funniestAwards
    +AwardDto[] accurateAwards
  }
  class ScoreRowDto {
    +string playerId
    +int rank
    +bool winner
    +int total
    +int fromChoices
    +int fromFunniest
    +int fromAccurate
    +int cardsWritten
    +decimal pointsPerCard
  }
  class AwardDto {
    +string cardId
    +string text
    +string authorId
    +string subjectId
    +int votes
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
  RoomSnapshot "1" *-- "1" Settings
  RoomSnapshot "1" *-- "0..16" ProgressDto
  RoomSnapshot "1" *-- "0..1" VotingBoardDto
  RoomSnapshot "1" *-- "0..1" RevealedBoardDto
  RoomSnapshot "1" *-- "0..1" ScoresDto
  RoomSnapshot "1" *-- "0..1" IntroductionDto
  IntroductionDto "1" *-- "0..6" QuestionDto
  IntroductionDto "1" *-- "0..16" AnsweredDto
  IntroductionDto "1" *-- "0..*" AnswerDto
  BoardDto "1" *-- "0..*" CardDto
  VotingBoardDto "1" *-- "0..*" CardDto
  RevealedBoardDto "1" *-- "0..*" RevealedCardDto
  CardDto <|-- RevealedCardDto
  ScoresDto "1" *-- "1..16" ScoreRowDto
  ScoresDto "1" *-- "0..*" AwardDto
  RoomSnapshot --> Phase
```

## Acceptance criteria

- Given a non-host calls `StartMatch`, then the result is `ok: false` with `NotHost` and no event is sent (IKI-16-R4).
- Given `PlaceCard` during Writing, then the result is `WrongPhase` (IKI-16-R1, IKI-16-R4).
- Given a player reconnects during Building, then their `RoomSnapshot` includes `myHand` and no other player's hand (IKI-16-R5).
- Given `authorId` on a `CardDto`, then it is empty in every message before Reveal (IKI-25).
- Given a client at version 4 receives an event of version 6, then it applies nothing and requests a fresh `RoomSnapshot` (IKI-16-R7).
- Given a match starts, then `PhaseChanged` and `SlotsAssigned` carry the same version, one above the lobby's last, and the client applies both (IKI-16-R6, IKI-16-R9).
- Given a client at version 5 receives an event of version 4, then its view of the room does not change and it requests nothing (IKI-16-R10).
- Given a server type is changed without regenerating client types, then the build fails (IKI-16-R8).
- Given a player opens the room in a second tab, then the first tab's connection receives `ConnectionReplaced` and no other connection does (IKI-16-R2, IKI-24-R12).
- Given two server instances save the same room at the same moment and the second fails twice, then its caller's result is `ok: false` with `TryAgain` and no event is sent (IKI-16-R4, IKI-32-R5).

## Notes and open questions

- Where a command could be refused for more than one reason, the reasons are checked in this order and the first that applies is returned: `RateLimited`, `RoomNotFound`, `NotHost`, `WrongPhase`, ownership (`NotYourSlot`, `NotYourCard`), input validity (`TextInvalid`, `CircleInvalid`, `NameInvalid`, `CardNotOnBoard`), then rule limits (`NameTaken`, `RoomFull`, `TooFewPlayers`, `ChoiceLimitReached`, `OwnCardVote`). Per-command decision tables are formalised in IKI-46.
- What the fields of `RoomSnapshot` beyond the room itself are for:
  - `viewerId` is the player the snapshot was made for. The server sets it from the connection (IKI-25-R1).
  - `progress` is how far each player is in a timed phase: slots filled in Writing, cards chosen in Building. `ready` there means ready in Writing and board submitted in Building.
  - `choiceLimit` is how many cards of their hand the viewer may choose (IKI-20-R4).
  - `voting` is set only in Voting, `reveal` only in Reveal and `scores` only in Scores. `boards` holds the boards revealed so far.
  - `variant` is `Duo`, `Standard` or `LargeGroup` while a match is played, and empty in the lobby (IKI-40-R1). `PhaseChanged` names it when the match starts.
  - `gallery` and `votesLeft` are set only while a large group votes: every board at once, and how many votes of each category the viewer still has (IKI-40-R13). `voting` is then empty. In Duo `voting` is the viewer's own board (IKI-40-R8).
  - `revealPaused` is true while the host of a large group has paused the reveal (IKI-40-R16). In a large group `deadline` in Reveal is when the next board is shown.
  - `cardsWritten` and `pointsPerCard` in a leaderboard row are for IKI-40-R23. `pointsPerCard` is the total divided by the cards written, to one decimal place, and 0 where no card was written.
  - In `VotingBoardDto`, `myFunniestVote` and `myAccurateVote` are the viewer's own votes, and `myCardIds` are the cards on the board that the viewer wrote and may not vote for (IKI-21-R5). No other player's votes and no author are sent before Reveal (IKI-25-R3, IKI-25-R4).
  - `serverTime` is the server's clock when it made the snapshot. The client measures its own clock against it and counts down to the deadline on the server's clock (IKI-24-R2).
  - `choicePercent` in `Settings` is the share of a hand a player may choose, from 25 to 100 (IKI-14 settings table).
- The diagram is the contract in outline. The client's types in `web/src/domain/match/contract.ts` follow it; they group the two own votes and the two award lists by category.
- One command can send several events, for example `PhaseChanged` and `SlotsAssigned` when a match starts. They carry the same version (IKI-16-R6), so a client applies an event whose version is the one it has or one above (IKI-16-R9). A `RoomSnapshot` is taken whatever its version.
- The variants of IKI-40 added one command, `SetRevealPaused`, and two events, `VotingGalleryShown` and `RevealPauseChanged`. No error code was added: in a large group a vote beyond the three of its category is not refused, it moves the voter's earliest vote of that category, and the server answers with that voter's `VotingGalleryShown`.
- In Duo, `authorId` is given on every card from Building on, since each player knows who wrote their cards (IKI-40-R7). In the other variants it stays empty until Reveal (IKI-25-R3).
- `ConnectionReplaced` is sent to one connection, not to a room: the same player has opened the room on a newer connection, which now has the seat (IKI-24-R12). It carries the room's version like every event (IKI-16-R6) and changes nothing in the room.
- `TryAgain` is the retryable error of IKI-32-R5: another server instance saved the room first, twice. It is also the retryable error of IKI-27-R11, given while the store cannot be reached. Either way the command changed nothing and may be sent again. It is checked last, since it is found only when the room is loaded or saved.
- The snapshot also carries `rules`, the rule values of the room (IKI-50-R8): `id`, `version` and `name`, then `variants`, `points`, `timers`, `choice` and `showAuthors` in the shape of a rule set document. It is the rule set the match was started under, or in the lobby the one the next match will start under. No event carries it: a room's rule set changes only when a match starts or ends, and the client keeps the one from its snapshot. A client that is sent none reads the room as playing the standard rule set.
- Introductions (IKI-57) added one command, `SaveIntroduction`, two events, `IntroductionChanged` and `IntroductionsShown`, the error code `IntroductionsOff`, the setting `introductions` and the snapshot field `introduction`. `IntroductionsOff` is checked with `WrongPhase`, after it. In `introduction`, `questions` and `answered` are the same for every player. `myAnswers` holds the viewer's own answers. `subjectAnswers` is empty before Writing and for a spectator; from Writing on it holds the answers of the subjects of the viewer's slots and of no one else (IKI-57-R11, IKI-57-R14). `kind` is `biographical` or `interpersonal`. `introduction` is empty in a room that has never had Introductions on.
- Anti-ikigai (IKI-60), once built, adds the setting `antiIkigai` and the mark `anti` on `SlotDto` and on `CardDto`. No command, event or error code is added: an anti card is placed, voted for and removed with the commands every card has.
- Data transfer types here are separate from the domain classes in IKI-34; the application layer maps between them.
- Out of scope: versioning the contract across deployed releases; client and server ship together.
