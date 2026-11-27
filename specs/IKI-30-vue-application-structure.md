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

The web client is rebuilt from the single-file prototype as a Vue 3 and TypeScript application with separate components, stores, routes and a pure domain module.

## User story

As a developer, I want the client split into small tested parts, so that solo and multiplayer can share code and change safely.

## Requirements (EARS)

- **IKI-30-R1** (Ubiquitous) The client shall be built with Vue 3 single-file components using the Composition API, TypeScript in strict mode, Vite, Vue Router and Pinia.
- **IKI-30-R2** (Ubiquitous) The client shall be organised into the folders in the structure table, and no file shall import from a folder to its right in the dependency diagram.
- **IKI-30-R3** (Ubiquitous) The `domain` folder shall contain only pure TypeScript with no Vue, browser or network imports, and shall implement the shared kernel and Reflection rules of IKI-34.
- **IKI-30-R4** (Ubiquitous) Components shall receive data through props and stores and shall not call the API or the hub directly.
- **IKI-30-R5** (Ubiquitous) The deck cards, prompts and friend prompts shall live in a data module, separate from code.
- **IKI-30-R6** (Ubiquitous) All user-visible text shall be defined in one messages module so that it can be translated later.
- **IKI-30-R7** (Ubiquitous) The client shall read the API and hub base URLs from build-time environment variables.
- **IKI-30-R8** (Ubiquitous) The production build shall be static files that can be served from any static host, with client-side routing falling back to `index.html`.
- **IKI-30-R9** (Ubiquitous) The build shall fail on type errors, lint errors and failing unit tests.

### Structure

| Folder under `web/src` | Contents | Examples |
|---|---|---|
| `domain/` | Pure rules and types | `circle.ts`, `region.ts`, `cardText.ts`, `deckBuilder.ts`, `soloGame.ts` |
| `data/` | Card content | `deck.ts`, `prompts.ts`, `friendPrompts.ts` |
| `services/` | Outside world | `apiClient.ts`, `matchConnection.ts`, `localCache.ts`, `identity.ts` |
| `stores/` | Pinia stores | `soloStore.ts`, `roomStore.ts`, `playerStore.ts` |
| `components/` | Reusable UI | `GameCard.vue`, `CircleToggles.vue`, `IkigaiDiagram.vue`, `RegionPanel.vue`, `ResultsSummary.vue`, `CountdownTimer.vue` |
| `views/` | Routed screens | `HomeView.vue`, `solo/*.vue`, `room/*.vue` |
| `router/` | Routes | `index.ts` |
| `i18n/` | Text | `messages.en.ts` |

### Prototype to Vue mapping

| Prototype function in `index.html` | Becomes |
|---|---|
| `regionOf`, `groupByRegion`, `keyOf`, `circlesAt` | `domain/region.ts` |
| `buildDeck`, `shuffle` | `domain/deckBuilder.ts` |
| `sanitize`, `cleanText` | `domain/soloGame.ts`, `domain/cardText.ts` |
| `cardView` | `GameCard.vue` with `CircleToggles.vue` |
| `diagram` | `IkigaiDiagram.vue` |
| `renderResults` | `ResultsView.vue`, `RegionPanel.vue`, `ResultsSummary.vue` |
| `state`, `save`, `load` | `soloStore.ts`, `localCache.ts`, `apiClient.ts` |

## Diagram

```mermaid
flowchart LR
  Views["views"] --> Components["components"]
  Views --> Stores["stores"]
  Components --> Stores
  Stores --> Services["services"]
  Stores --> Domain["domain"]
  Components --> Domain
  Services --> Domain
  Domain --> Data["data"]
  Services --> Net(["API and SignalR hub"])
```

```mermaid
classDiagram
  class SoloStore {
    +SoloGame game
    +bool unsaved
    +startGame(mode)
    +keepCard(text, circles, source)
    +discard()
    +undo()
    +startFriendRound()
    +importGame(json)
  }
  class RoomStore {
    +RoomSnapshot snapshot
    +ConnectionState connection
    +applyEvent(event)
    +createRoom(name)
    +joinRoom(code, name)
    +saveSlot(slotId, text)
    +placeCard(cardId, circles)
    +castVote(subjectId, category, cardId)
  }
  class PlayerStore {
    +string playerId
    +string token
    +ensureIdentity()
  }
  class MatchConnection {
    +start(token)
    +invoke(command, payload)
    +onEvent(handler)
    +stop()
  }
  class ApiClient {
    +getSoloGame()
    +putSoloGame(game)
    +deleteSoloGame()
    +createPlayer()
  }
  SoloStore --> ApiClient
  SoloStore --> PlayerStore
  RoomStore --> MatchConnection
  RoomStore --> PlayerStore
  MatchConnection --> PlayerStore
```

## Acceptance criteria

- Given the `domain` folder, then a lint rule fails the build if it imports `vue`, `pinia`, a service or a browser global (IKI-30-R3).
- Given any component, then it contains no `fetch` call and no SignalR import (IKI-30-R4).
- Given a deep link such as `/room/K7QXM` on the static host, then the application loads and routes correctly (IKI-30-R8).
- Given a type error, then `npm run build` fails (IKI-30-R9).
- Given the Vue solo game and the prototype side by side, then the scenarios in IKI-2 to IKI-12 behave the same in both.

## Notes and open questions

- This replaces the single-file delivery of the prototype. The prototype is kept only as a reference.
- Open question: is a component library wanted, or hand-written styles carried over from the prototype? This ticket assumes the prototype's styles are carried over.
