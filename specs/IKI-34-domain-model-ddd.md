# IKI-34: Domain model — domain-driven design and class diagrams

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | Highest |
| Story points | 8 |
| Labels | platform, domain, ddd, architecture |
| Component | Game server, Web client (Vue) |
| Depends on | IKI-8, IKI-14 |

## Summary

The domain model for the whole game, designed with domain-driven design on both sides: the game server and the web client. It sets out the shared language, the bounded contexts and how they relate, the aggregates with their rules, the domain events, and the layering of the .NET solution and of the Vue client. Class diagrams show each context.

The two sides use one model but do not play the same part in it. The server owns the rules of the Match context and is the only place a match changes. The client owns the Reflection rules, so the solo game works offline, and for the Match context it holds a read model built from what the server sends.

## User story

As a developer, I want the rules of the game expressed once, in plain domain classes with the same words the players use, so that the code can be read against the rulebook and tested without infrastructure.

## Requirements (EARS)

- **IKI-34-R1** (Ubiquitous) Code, tests, tickets and user interface text shall use the terms in the ubiquitous language table with the meanings given there.
- **IKI-34-R2** (Ubiquitous) The system shall be divided into the bounded contexts Reflection, Match and Identity, with a Shared Kernel, as in the context map.
- **IKI-34-R3** (Ubiquitous) The .NET solution shall have the projects in the layering table, and the domain project shall reference no other project and no infrastructure package.
- **IKI-34-R4** (Ubiquitous) Each aggregate shall be changed only through methods on its root, and those methods shall enforce the invariants listed for it.
- **IKI-34-R5** (Ubiquitous) Value objects shall be immutable, compared by value, and impossible to construct in an invalid state.
- **IKI-34-R6** (Event-driven) When an aggregate method changes state, it shall record a domain event from the events table.
- **IKI-34-R7** (Unwanted behaviour) If a method call would break an invariant, then the aggregate shall leave its state unchanged and return a rule violation carrying an error code from IKI-16.
- **IKI-34-R8** (Ubiquitous) Each aggregate shall be loaded and saved whole through one repository interface defined in the domain layer.
- **IKI-34-R9** (Ubiquitous) The application layer shall contain one handler per command, which loads one aggregate, calls one method, saves, and publishes the recorded events.
- **IKI-34-R10** (Ubiquitous) Calculations that span entities and hold no state — slot allocation, scoring, deck building — shall be domain services.
- **IKI-34-R11** (Ubiquitous) The Shared Kernel shall be implemented in C# and in TypeScript and kept identical by the shared test cases of IKI-28-R5.
- **IKI-34-R12** (Ubiquitous) Time, randomness and identifier generation shall be supplied to the domain through interfaces so that tests are deterministic.

### Domain-driven design on the client

- **IKI-34-R13** (Ubiquitous) The game server and the web client shall both be built with domain-driven design, using the same ubiquitous language, the same bounded contexts and the same names for the same things.
- **IKI-34-R14** (Ubiquitous) The web client shall have the layers in the client layering table, and its domain layer shall import nothing from Vue, Pinia, the browser, the network or any other layer.
- **IKI-34-R15** (Ubiquitous) The client's domain layer shall be divided into one folder for each of the Shared Kernel and the Reflection, Match and Identity contexts, and no context folder shall import from another except from the Shared Kernel.
- **IKI-34-R16** (Ubiquitous) The client's Reflection context shall hold the SoloGame aggregate with every rule of the solo game, changed only through methods on its root as IKI-34-R4 requires.
- **IKI-34-R17** (Ubiquitous) The client's Match context shall hold a read model of the room, built only from the snapshots and events the server sends, and shall decide no outcome of a match.
- **IKI-34-R18** (Ubiquitous) The client's Match context may check a command before it is sent, using the Shared Kernel and the limits in the latest snapshot, only so that a player sees a problem sooner; the server's answer shall always be the one shown as final.
- **IKI-34-R19** (Ubiquitous) The client's value objects shall be immutable, compared by value and impossible to construct in an invalid state, as IKI-34-R5 requires of the server's.
- **IKI-34-R20** (Ubiquitous) The client's application layer shall hold one use case for each command a player can give, and each use case shall call the domain and the interfaces of the domain layer and nothing else.
- **IKI-34-R21** (Ubiquitous) The client's domain layer shall define the interfaces through which games are saved and the server is reached, and the infrastructure layer shall implement them.
- **IKI-34-R22** (Ubiquitous) Stores, components and views shall hold no rule of the game, and shall reach the domain only through use cases and the read model.
- **IKI-34-R23** (Unwanted behaviour) If a term names different things in the C# and the TypeScript code, or one thing has different names, then the architecture test of the side that departs from the ubiquitous language table shall fail.

### Ubiquitous language

| Term | Meaning |
|---|---|
| Circle | One of love, good, needs, paid |
| Circle set | The circles a card has been placed in; never empty once placed |
| Region | The named area for a circle set, for example Passion or Ikigai (IKI-8) |
| Card | A short statement, at most 80 characters, about a person |
| Deck card | A ready-made card dealt in the solo game |
| Prompt | A question whose answer becomes a card |
| Solo game | One player's deck, kept cards and progress |
| Duel | Two deck cards shown together, of which the player takes one to sort (IKI-54) |
| Second look | The one discarded deck card that comes back at the end of the deck (IKI-54) |
| Final cut | The choice of the 3 cards that stay in all four circles (IKI-54) |
| Voyage | A solo game played as a trip to four islands: its dock, its cards aboard and how far it has come (IKI-62) |
| Dock | The 20 deck cards laid out at the start of a voyage, from which the player takes cards aboard (IKI-62) |
| Card aboard | A card the player took from the dock or wrote there, with the circles it has gone into so far (IKI-62) |
| Island | One stop of a voyage: one circle and its one question, asked of each card aboard (IKI-62) |
| Thread | What several deck cards have in common, such as making and mending; it is never shown on a card (IKI-62) |
| Remark | A fact the game states about the player's decisions on a voyage (IKI-62) |
| Logbook | The remarks made when a voyage arrives, and the cards left on the dock (IKI-62) |
| Theme | A named pool of deck cards and prompts that the player may choose for a solo game (IKI-55) |
| Rare card | A deck card that is dealt in only some solo games (IKI-55) |
| Card of the day | The daily prompt that every player has on the same day (IKI-55) |
| Reading | One or two sentences that state the counts of a solo game's kept cards (IKI-56) |
| Ikigai sentence | The sentence "My ikigai is ..." that the player finishes on the results screen (IKI-56) |
| Last result | The counts and the ikigai sentence of the solo game before this one (IKI-56) |
| Room | A group of up to 16 seated players and their settings, identified by a room code |
| Variant | The form of the game chosen from the player count at match start: Duo, Standard or Large group (IKI-40) |
| Rule set | The game's numbers as data, with an id and a version: the variant table, the points, the timers and the choice limit (IKI-50) |
| Spectator | Someone who joined after the match started and plays from the next match |
| Host | The player who controls the room |
| Introduction | One player's answers to the room's introduction questions, read by the authors who write about them (IKI-57) |
| Introduction question | One of the six questions a room asks every player, biographical or interpersonal (IKI-57) |
| Introduction answer | A player's answer to one introduction question, at most 120 characters (IKI-57) |
| Match | One pass through Writing, Building, Voting, Reveal and Scores |
| Writing slot | A card an author has been asked to write about a subject for a circle |
| Author | The player who wrote a card |
| Subject | The player a card is about |
| Hand | The match cards written about one subject |
| Board | The cards a subject chose from their hand, each with its circle set |
| Anti card, Anti slot | A card, and the slot it is written in, that answers the opposite question for its circle: what a player hates, is bad at, is not needed for or would not be paid for (IKI-60) |
| Anti circle, Anti board, Anti-ikigai | A circle under its anti name; the anti cards a subject chose; the region of all four anti circles (IKI-60) |
| Vote | One player's choice of funniest or most accurate card on a board |
| Score | Points an author earns from choices and votes (IKI-22) |

### Bounded contexts

| Context | Responsibility | Aggregates | Tickets |
|---|---|---|---|
| Shared Kernel | Circles, regions, card text | none; value objects only | IKI-8 |
| Reflection | The solo game | SoloGame | IKI-2 to IKI-11, IKI-54 to IKI-56, IKI-62 |
| Match | Rooms and multiplayer matches | Room (contains Match) | IKI-14 to IKI-25, IKI-57, IKI-60 |
| Identity | Anonymous players and tokens | Player | IKI-33 |
| Print (supporting) | Laying out printable cards and sheets | none; reads Shared Kernel and card data | IKI-35 to IKI-39 |

### Aggregates and invariants

| Aggregate root | Invariants enforced |
|---|---|
| SoloGame | Deck order fixed after creation; position between 0 and deck length; every kept card has valid text and a non-empty circle set; undo reverses only the latest history entry |
| Room | 2 to 16 seated players to start; variant fixed at start; display names unique; exactly one host who is seated; settings within their ranges; phase only moves forward; version rises by one per change; an introduction answer is changed only by its player, only in the Lobby and only while Introductions is on (IKI-57) |
| Match, inside Room | A slot is edited only by its author and only in Writing; a card is placed only by its subject and only in Building; chosen cards per board never exceed the choice limit; one vote per voter, category and board; no vote for one's own card; removed cards neither show nor score |
| Player | Identifier never changes |

### Domain events

| Event | Raised by | Used for |
|---|---|---|
| `PlayerSeated`, `PlayerUnseated`, `HostChanged` | Room | Lobby updates |
| `SettingsChanged` | Room | Lobby updates |
| `MatchStarted` | Room | Deal writing slots |
| `SlotSaved`, `PlayerReadyChanged` | Match | Progress |
| `PhaseAdvanced` | Room | Screen change, new deadline |
| `HandsDealt` | Match | Private hands |
| `CardPlaced`, `BoardSubmitted` | Match | Progress |
| `VoteCast`, `VotingBoardAdvanced` | Match | Progress, next board |
| `CardRemoved` | Match | Hide card, rescore |
| `BoardRevealed` | Match | Reveal |
| `MatchScored` | Match | Leaderboard |
| `RoomClosed` | Room | Clean-up |

### Layering of the .NET solution

| Project | Layer | Contains | May reference |
|---|---|---|---|
| `Ikigai.Domain` | Domain | Value objects, entities, aggregates, domain services, domain events, repository interfaces | nothing |
| `Ikigai.Application` | Application | Commands, handlers, data transfer types, per-player view builders | Domain |
| `Ikigai.Infrastructure` | Infrastructure | Cosmos DB repositories, clock, random source, token service | Domain, Application |
| `Ikigai.Api` | Adapters | `MatchHub`, REST controllers, deadline background service, start-up | Application, Infrastructure |
| `Ikigai.Domain.Tests`, `Ikigai.Api.Tests` | Tests | Unit and integration tests (IKI-28) | as needed |

### Layering of the web client

| Folder under `web/src` | Layer | Contains | May import |
|---|---|---|---|
| `domain/shared/` | Domain | Circle, CircleSet, Region, CardText | nothing |
| `domain/reflection/` | Domain | SoloGame aggregate, SoloCard, DeckBuilder, the `SoloGameRepository` interface | `domain/shared` |
| `domain/match/` | Domain | RoomView read model, its hand, board and score views, pre-send checks, the `MatchGateway` interface | `domain/shared` |
| `domain/identity/` | Domain | PlayerId, the `IdentityProvider` interface | `domain/shared` |
| `application/` | Application | Use cases, one per command; the Pinia stores that hold what the screens show; `Clock` and `RandomSource` interfaces | Domain |
| `infrastructure/` | Infrastructure | REST client, SignalR connection, local cache, identity storage, and the demo-mode stand-in (IKI-51), each implementing a domain interface | Domain, Application |
| `presentation/` | Presentation | Components, views, router, messages | Application, Domain types |
| `data/` | Content | Deck cards, prompts, friend prompts | nothing |

### What each side owns

| Context | Game server (C#) | Web client (TypeScript) |
|---|---|---|
| Shared Kernel | Full implementation | Full implementation, kept identical by shared test cases (IKI-34-R11) |
| Reflection | Checks a saved solo game with the same rules (IKI-11-R6) | Owns the rules: the SoloGame aggregate runs in the browser |
| Match | Owns the rules: the Room aggregate is the only place a match changes | Read model and pre-send checks only (IKI-34-R17, IKI-34-R18) |
| Identity | Issues and checks player tokens | Stores the token and presents it |

## Diagram

Context map:

```mermaid
flowchart LR
  SK["Shared Kernel<br/>Circle, CircleSet, Region, CardText"]
  REF["Reflection context<br/>SoloGame"]
  MAT["Match context<br/>Room, Match"]
  IDN["Identity context<br/>Player"]
  PRN["Print context<br/>supporting"]
  REF -- "shared kernel" --> SK
  MAT -- "shared kernel" --> SK
  PRN -- "shared kernel" --> SK
  REF -- "customer of: PlayerId" --> IDN
  MAT -- "customer of: PlayerId" --> IDN
  MAT -. "published cards, mapped by the client<br/>into friend cards (IKI-23-R6)" .-> REF
  PRN -. "reads card data" .-> REF
```

Shared Kernel and Reflection context:

```mermaid
classDiagram
  class Circle {
    <<enumeration>>
    Love
    Good
    Needs
    Paid
  }
  class CircleSet {
    <<value object>>
    -Circle[] circles
    +Of(circles) CircleSet
    +Contains(circle) bool
    +Count int
    +Key string
  }
  class Region {
    <<value object>>
    +string Key
    +string Name
    +string Note
    +bool IsIkigai
    +bool IsOppositePair
    +From(circleSet) Region
  }
  class CardText {
    <<value object>>
    +string Value
    +Create(raw) CardText
  }
  class CardSource {
    <<enumeration>>
    Deck
    Prompt
    Own
    Friend
  }
  class SoloGame {
    <<aggregate root>>
    +PlayerId Owner
    +GameMode Mode
    +SoloPhase Phase
    +int Position
    +Start(mode, deckBuilder) SoloGame
    +KeepCurrent(circleSet)
    +AnswerPrompt(text, circleSet)
    +AddOwnCard(text, circleSet)
    +DiscardCurrent()
    +Undo()
    +StartFriendRound(random)
    +AddFriendAnswer(text)
    +ReviewPending(keep, circleSet)
    +Finish()
  }
  class DeckItem {
    <<value object>>
    +DeckItemKind Kind
    +string Text
    +Circle PromptCircle
  }
  class SoloCard {
    <<entity>>
    +int Id
    +CardText Text
    +CardSource Source
    +CircleSet Circles
    +Region Region
  }
  class HistoryEntry {
    <<value object>>
    +int CardId
    +bool AdvancedDeck
  }
  class PendingCard {
    <<value object>>
    +CardText Text
    +Circle Circle
    +string Prompt
  }
  class DeckBuilder {
    <<domain service>>
    +Build(mode, random) DeckItem[]
  }
  class ISoloGameRepository {
    <<interface>>
    +Get(playerId) SoloGame
    +Save(game)
    +Delete(playerId)
  }
  CircleSet "1" o-- "1..4" Circle
  Region ..> CircleSet : derived from
  SoloGame "1" *-- "20..45" DeckItem : deck
  SoloGame "1" *-- "0..*" SoloCard : kept
  SoloGame "1" *-- "0..*" HistoryEntry
  SoloGame "1" *-- "0..*" PendingCard
  SoloCard --> CardText
  SoloCard --> CircleSet
  SoloCard --> CardSource
  SoloGame ..> DeckBuilder : uses
  ISoloGameRepository ..> SoloGame
```

Match context:

```mermaid
classDiagram
  class Room {
    <<aggregate root>>
    +RoomCode Code
    +int Version
    +Phase Phase
    +DateTime Deadline
    +PlayerId HostId
    +Seat(playerId, displayName)
    +Unseat(playerId)
    +ChangeSettings(by, settings)
    +StartMatch(by, allocator, clock)
    +AdvanceIfDue(clock)
    +MarkConnection(playerId, connected)
    +PlayAgain(by)
    +Close(reason)
  }
  class RoomCode {
    <<value object>>
    +string Value
  }
  class MatchSettings {
    <<value object>>
    +int WritingSeconds
    +int BuildingSeconds
    +int VotingSeconds
    +decimal ChoiceFraction
    +bool ShowAuthors
  }
  class SeatedPlayer {
    <<entity>>
    +PlayerId Id
    +DisplayName Name
    +int Seat
    +bool Connected
    +bool Ready
  }
  class Match {
    <<entity>>
    +int RevealIndex
    +SaveSlot(author, slotId, text)
    +SetReady(player, ready)
    +DealHands(random)
    +PlaceCard(subject, cardId, circleSet)
    +SubmitBoard(subject)
    +CastVote(voter, subject, category, cardId)
    +RemoveCard(cardId)
    +Score(calculator) Scoreboard
  }
  class WritingSlot {
    <<entity>>
    +SlotId Id
    +PlayerId Author
    +PlayerId Subject
    +Circle Circle
    +CardText Text
  }
  class MatchCard {
    <<entity>>
    +CardId Id
    +PlayerId Author
    +PlayerId Subject
    +Circle SuggestedCircle
    +CardText Text
    +CircleSet Circles
    +bool Removed
    +bool IsChosen
  }
  class Board {
    <<entity>>
    +PlayerId Subject
    +bool Submitted
    +int ChoiceLimit
  }
  class Vote {
    <<value object>>
    +PlayerId Voter
    +PlayerId Subject
    +VoteCategory Category
    +CardId Card
  }
  class VoteCategory {
    <<enumeration>>
    Funniest
    Accurate
  }
  class Scoreboard {
    <<value object>>
    +ScoreLine[] Lines
    +PlayerId[] Winners
    +CardId[] FunniestCards
    +CardId[] MostAccurateCards
  }
  class ScoreLine {
    <<value object>>
    +PlayerId Player
    +int FromChoices
    +int FromFunniest
    +int FromAccurate
    +int Total
    +int Rank
  }
  class SlotAllocator {
    <<domain service>>
    +VariantFor(playerCount) Variant
    +Allocate(players, variant) WritingSlot[]
  }
  class ScoreCalculator {
    <<domain service>>
    +Calculate(cards, votes, players) Scoreboard
  }
  class IRoomRepository {
    <<interface>>
    +Get(code) Room
    +Add(room)
    +Save(room, expectedVersion)
    +FindDue(now) RoomCode[]
  }
  Room "1" *-- "1" RoomCode
  Room "1" *-- "1" MatchSettings
  Room "1" *-- "1..16" SeatedPlayer
  Room "1" *-- "0..1" Match
  Match "1" *-- "0..*" WritingSlot
  Match "1" *-- "0..*" MatchCard
  Match "1" *-- "0..16" Board
  Match "1" *-- "0..*" Vote
  Vote --> VoteCategory
  Match ..> Scoreboard : produces
  Scoreboard "1" *-- "2..16" ScoreLine
  Room ..> SlotAllocator : uses
  Match ..> ScoreCalculator : uses
  IRoomRepository ..> Room
```

Layers of the web client and the flow of a command:

```mermaid
classDiagram
  class BuildingView {
    <<presentation>>
  }
  class RoomStore {
    <<application>>
    +RoomView room
    +ConnectionState connection
  }
  class PlaceCard {
    <<use case>>
    +execute(cardId, circles) CommandResult
  }
  class RoomView {
    <<domain read model>>
    +Phase phase
    +HandView hand
    +BoardView board
    +apply(event) RoomView
    +canPlace(cardId, circleSet) Check
  }
  class CircleSet {
    <<value object>>
  }
  class MatchGateway {
    <<domain interface>>
    +send(command) CommandResult
    +onEvent(handler)
  }
  class SignalRMatchGateway {
    <<infrastructure>>
  }
  class DemoMatchGateway {
    <<demo infrastructure>>
  }
  BuildingView ..> RoomStore : reads
  BuildingView ..> PlaceCard : calls
  PlaceCard ..> RoomView : pre-send check
  PlaceCard ..> MatchGateway : sends
  PlaceCard ..> RoomStore : updates
  RoomStore *-- RoomView
  RoomView ..> CircleSet
  SignalRMatchGateway ..|> MatchGateway
  DemoMatchGateway ..|> MatchGateway
```

Layers of the server and the flow of a command:

```mermaid
classDiagram
  class MatchHub {
    <<adapter>>
    +PlaceCard(cardId, circles) CommandResult
  }
  class PlaceCardCommand {
    <<application>>
    +RoomCode Room
    +PlayerId Caller
    +CardId Card
    +Circle[] Circles
  }
  class PlaceCardHandler {
    <<application>>
    +Handle(command) CommandResult
  }
  class ViewBuilder {
    <<application>>
    +SnapshotFor(room, playerId) RoomSnapshot
  }
  class Room {
    <<domain>>
  }
  class IRoomRepository {
    <<domain interface>>
  }
  class CosmosRoomRepository {
    <<infrastructure>>
  }
  class IEventPublisher {
    <<application interface>>
    +ToRoom(code, event)
    +ToPlayer(playerId, event)
  }
  class SignalREventPublisher {
    <<infrastructure>>
  }
  MatchHub ..> PlaceCardCommand : creates
  MatchHub ..> PlaceCardHandler : calls
  PlaceCardHandler ..> IRoomRepository
  PlaceCardHandler ..> Room : one method call
  PlaceCardHandler ..> ViewBuilder
  PlaceCardHandler ..> IEventPublisher
  CosmosRoomRepository ..|> IRoomRepository
  SignalREventPublisher ..|> IEventPublisher
```

## Acceptance criteria

- Given the `Ikigai.Domain` project file, then it has no project or package references beyond the base library (IKI-34-R3).
- Given an architecture test, then it fails if Domain references Application, Infrastructure or Api, or if Application references Infrastructure (IKI-34-R3).
- Given `CircleSet.Of` with no circles, or `CardText.Create` with 81 characters after cleaning, then construction fails (IKI-34-R5).
- Given `Match.PlaceCard` beyond the choice limit, then the match is unchanged and the result carries `ChoiceLimitReached` (IKI-34-R4, IKI-34-R7).
- Given each invariant in the table, then a domain unit test tries to break it and fails to (IKI-34-R4).
- Given a successful `Match.CastVote`, then exactly one `VoteCast` event is recorded (IKI-34-R6).
- Given a fixed random source and clock, then `SlotAllocator` and `DeckBuilder` return the same result on every run (IKI-34-R12).
- Given any command handler, then it loads and saves exactly one aggregate (IKI-34-R9).
- Given the names of public domain types and methods, then each appears in or is built from the ubiquitous language table (IKI-34-R1).
- Given the client's `domain` folder, then a lint rule fails the build if a file in it imports `vue`, `pinia`, a browser global, or anything from `application`, `infrastructure` or `presentation` (IKI-34-R14).
- Given `domain/match`, then a lint rule fails the build if it imports from `domain/reflection` or `domain/identity` (IKI-34-R15).
- Given the solo game with the network turned off, then every solo scenario of IKI-2 to IKI-10 still passes, because the rules are in the client's Reflection context (IKI-34-R16).
- Given a room snapshot and a list of events, when they are applied to RoomView, then the result equals the server's next snapshot for that player, and RoomView has no method that scores, deals or advances a phase (IKI-34-R17).
- Given a card placed beyond the choice limit, when the pre-send check passes it by mistake, then the server's `ChoiceLimitReached` is what the player sees and the board is unchanged (IKI-34-R18).
- Given `CircleSet.of` with no circles in TypeScript, then construction fails as it does in C# (IKI-34-R19).
- Given any component or store, then it contains no comparison against a rule number such as the choice limit or the 80-character limit; those live in the domain layer (IKI-34-R22).
- Given the public type names of the C# and TypeScript domain layers, then an architecture test on each side fails for a name that is not in the ubiquitous language table (IKI-34-R23).

## Notes and open questions

- Match is an entity inside the Room aggregate, not a separate aggregate, because every match rule needs the room's players and phase, and the two are stored and versioned as one document (IKI-32).
- Reflection rules run in the browser (TypeScript, `web/src/domain/reflection`) so the solo game works offline; the server validates saved solo games with the same rules in C# (IKI-11-R6).
- The Print context is a supporting context with no aggregates of its own.
- A voyage (IKI-62) is a value inside the SoloGame aggregate, not an aggregate of its own: it is saved, restored and cleaned with the solo game, and its cards become the solo game's kept cards when it arrives. A thread is not a theme: Theme is the term of IKI-55 for a pool of cards the player may choose.
- The client does not copy the Room aggregate. Two copies of the match rules would drift apart, and the server must decide in any case (IKI-25). The client's Match context is therefore a read model, and the only match logic it runs is the pre-send checks, which use Shared Kernel rules that are already kept identical on both sides.
- Pinia stores are application state, not domain objects: a store holds the current SoloGame or RoomView and exposes it to the screens, and the use cases are the only code that replaces what a store holds.
- Open question: if matches become long-lived or rooms host many matches, Match may need to become its own aggregate.
