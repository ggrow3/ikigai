# IKI-30: Vue application structure

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | Highest |
| Story points | 8 |
| Labels | platform, vue |
| Component | Web client (Vue) |
| Depends on | IKI-34 |

## Summary

The web client is rebuilt from the single-file prototype as a Vue 3 and TypeScript application designed with domain-driven design: a pure domain layer divided by bounded context, an application layer of use cases and stores, an infrastructure layer for the outside world, and a presentation layer of components and views (IKI-34).

## User story

As a developer, I want the client split into small tested parts, so that solo and multiplayer can share code and change safely.

## Requirements (EARS)

- **IKI-30-R1** (Ubiquitous) The client shall be built with Vue 3 single-file components using the Composition API, TypeScript in strict mode, Vite, Vue Router and Pinia.
- **IKI-30-R2** (Ubiquitous) The client shall be organised into the layer folders in the structure table, and no file shall import against the arrows of the dependency diagram.
- **IKI-30-R3** (Ubiquitous) The `domain` folder shall contain only pure TypeScript with no Vue, browser or network imports, and shall implement the client's part of each bounded context as IKI-34-R15 to IKI-34-R19 set out.
- **IKI-30-R4** (Ubiquitous) Components shall receive data through props and stores, shall act only by calling use cases, and shall not call the API or the hub directly.
- **IKI-30-R10** (Ubiquitous) Each use case in the `application` folder shall be one exported function in a file of its own, named for the command it carries out.
- **IKI-30-R11** (Ubiquitous) The implementations in the `infrastructure` folder shall be chosen in one composition file at start-up, so that demo mode (IKI-51) swaps them without a change to any other layer.
- **IKI-30-R5** (Ubiquitous) The deck cards, prompts and friend prompts shall live in a data module, separate from code.
- **IKI-30-R6** (Ubiquitous) All user-visible text shall be defined in one messages module so that it can be translated later.
- **IKI-30-R7** (Ubiquitous) The client shall read the API and hub base URLs from build-time environment variables.
- **IKI-30-R8** (Ubiquitous) The production build shall be static files that can be served from any static host, with client-side routing falling back to `index.html`.
- **IKI-30-R9** (Ubiquitous) The build shall fail on type errors, lint errors and failing unit tests.

### Structure

| Folder under `web/src` | Contents | Examples |
|---|---|---|
| `domain/shared/` | Shared Kernel | `circle.ts`, `circleSet.ts`, `region.ts`, `cardText.ts` |
| `domain/reflection/` | Solo game rules | `soloGame.ts`, `soloCard.ts`, `deckBuilder.ts`, `soloGameRepository.ts` |
| `domain/match/` | Read model of a room | `roomView.ts`, `handView.ts`, `boardView.ts`, `checks.ts`, `matchGateway.ts` |
| `domain/identity/` | Who the player is | `playerId.ts`, `identityProvider.ts` |
| `application/useCases/` | One per command | `startSoloGame.ts`, `keepCard.ts`, `joinRoom.ts`, `placeCard.ts`, `castVote.ts` |
| `application/stores/` | Pinia stores | `soloStore.ts`, `roomStore.ts`, `playerStore.ts` |
| `infrastructure/` | Outside world | `apiClient.ts`, `signalRMatchGateway.ts`, `localCache.ts`, `identity.ts`, `demo/*.ts`, `compose.ts` |
| `presentation/components/` | Reusable UI | `GameCard.vue`, `CircleToggles.vue`, `IkigaiDiagram.vue`, `RegionPanel.vue`, `ResultsSummary.vue`, `CountdownTimer.vue` |
| `presentation/views/` | Routed screens | `HomeView.vue`, `solo/*.vue`, `room/*.vue` |
| `presentation/router/` | Routes | `index.ts` |
| `presentation/i18n/` | Text | `messages.en.ts` |
| `data/` | Card content | `deck.ts`, `prompts.ts`, `friendPrompts.ts` |

### Prototype to Vue mapping

| Prototype function in `index.html` | Becomes |
|---|---|
| `regionOf`, `groupByRegion`, `keyOf`, `circlesAt` | `domain/shared/region.ts`, `domain/shared/circleSet.ts` |
| `buildDeck`, `shuffle` | `domain/reflection/deckBuilder.ts` |
| `sanitize`, `cleanText` | `domain/reflection/soloGame.ts`, `domain/shared/cardText.ts` |
| `cardView` | `GameCard.vue` with `CircleToggles.vue` |
| `diagram` | `IkigaiDiagram.vue` |
| `renderResults` | `ResultsView.vue`, `RegionPanel.vue`, `ResultsSummary.vue` |
| `state`, `save`, `load` | `soloStore.ts`, the solo use cases, and `localCache.ts` and `apiClient.ts` behind `SoloGameRepository` |

## Diagram

```mermaid
flowchart LR
  subgraph PRES ["presentation"]
    Views["views"] --> Components["components"]
  end
  subgraph APP ["application"]
    UseCases["use cases"] --> Stores["stores"]
  end
  subgraph DOM ["domain"]
    Reflection["reflection"] --> Shared["shared"]
    Match["match"] --> Shared
    Identity["identity"] --> Shared
  end
  Infra["infrastructure"]
  PRES --> APP
  PRES -. "types only" .-> DOM
  APP --> DOM
  Infra -- "implements the domain's interfaces" --> DOM
  Infra --> APP
  Reflection --> Data["data"]
  Infra --> Net(["API and SignalR hub"])
```

```mermaid
classDiagram
  class SoloStore {
    +SoloGame game
    +bool unsaved
    +replace(game)
  }
  class RoomStore {
    +RoomView room
    +ConnectionState connection
    +replace(room)
  }
  class PlaceCard {
    <<use case>>
    +execute(cardId, circles)
  }
  class KeepCard {
    <<use case>>
    +execute(text, circles, source)
  }
  class PlayerStore {
    +string playerId
    +string token
    +ensureIdentity()
  }
  class MatchGateway {
    <<domain interface>>
    +start(token)
    +send(command) CommandResult
    +onEvent(handler)
    +stop()
  }
  class SoloGameRepository {
    <<domain interface>>
    +load() SoloGame
    +save(game)
    +remove()
  }
  class SignalRMatchGateway {
    <<infrastructure>>
  }
  class ApiSoloGameRepository {
    <<infrastructure>>
  }
  PlaceCard --> RoomStore
  PlaceCard --> MatchGateway
  KeepCard --> SoloStore
  KeepCard --> SoloGameRepository
  SignalRMatchGateway ..|> MatchGateway
  ApiSoloGameRepository ..|> SoloGameRepository
  SignalRMatchGateway --> PlayerStore
```

## Acceptance criteria

- Given the `domain` folder, then a lint rule fails the build if it imports `vue`, `pinia`, another layer or a browser global (IKI-30-R3).
- Given a file in `presentation` that imports from `infrastructure`, then the build fails (IKI-30-R2).
- Given the `application/useCases` folder, then each file exports one function and the use cases cover every command in IKI-16 and every solo action in IKI-2 to IKI-7 (IKI-30-R10).
- Given demo mode, then the only file that differs from a normal start is the composition file's choice of implementations (IKI-30-R11).
- Given any component, then it contains no `fetch` call and no SignalR import (IKI-30-R4).
- Given a deep link such as `/room/K7QXM` on the static host, then the application loads and routes correctly (IKI-30-R8).
- Given a type error, then `npm run build` fails (IKI-30-R9).
- Given the Vue solo game and the prototype side by side, then the scenarios in IKI-2 to IKI-12 behave the same in both.

## Notes and open questions

- This replaces the single-file delivery of the prototype. The prototype is kept only as a reference.
- Open question: is a component library wanted, or hand-written styles carried over from the prototype? This ticket assumes the prototype's styles are carried over, as the design tokens of IKI-53.
