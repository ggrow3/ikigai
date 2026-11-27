# IKI-26: Multiplayer client in the Vue application

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 8 |
| Labels | multiplayer |
| Component | Web client (Vue) |
| Depends on | IKI-30, IKI-16, IKI-9 |

## Summary

How multiplayer fits into the Vue application: its routes, its store, its connection service, and which solo components it reuses.

## User story

As a player, I want solo and multiplayer to feel like one game, so that what I learn in one works in the other.

## Requirements (EARS)

- **IKI-26-R1** (Ubiquitous) The home screen shall offer "Play solo" and "Play with friends".
- **IKI-26-R2** (Ubiquitous) The application shall serve multiplayer under the routes `/play` (create or join) and `/room/:code` (the match).
- **IKI-26-R3** (Ubiquitous) The route `/room/:code` shall show the screen for the room's current phase, chosen from the room store, with no separate URL per phase.
- **IKI-26-R4** (Ubiquitous) One connection service shall own the SignalR connection, expose typed methods for the commands in IKI-16, and deliver events to the room store.
- **IKI-26-R5** (Ubiquitous) The room store shall hold the latest snapshot, apply events in version order, and be the only source of match data for components.
- **IKI-26-R6** (Ubiquitous) Multiplayer screens shall reuse the solo circle toggles, card component, diagram and results summary components without copying them.
- **IKI-26-R7** (Event-driven) When the player opens `/room/:code` without being seated, the client shall show the join step for that code (IKI-17).
- **IKI-26-R8** (Event-driven) When the player navigates away from a room during a match, the client shall ask for confirmation, and shall keep the seat if they return within the match.
- **IKI-26-R9** (Ubiquitous) The multiplayer code shall be loaded only when the player enters a multiplayer route.
- **IKI-26-R10** (Ubiquitous) Every multiplayer screen shall meet the accessibility and responsive rules in IKI-12.

## Diagram

```mermaid
flowchart TD
  Home["/ Home"] --> Solo["/solo Solo game"]
  Home --> Play["/play Create or join"]
  Play --> Room["/room/:code"]
  Link([Shared link]) --> Room
  Room --> Seated{Seated in this room?}
  Seated -- no --> Join["Join step"]
  Join --> Room
  Seated -- yes --> Phase{Phase in room store}
  Phase -- Lobby --> L[LobbyView]
  Phase -- Writing --> W[WritingView]
  Phase -- Building --> B[BuildingView]
  Phase -- Voting --> V[VotingView]
  Phase -- Reveal --> R[RevealView]
  Phase -- Scores --> S[ScoresView]
  B -. reuses .-> Shared["CircleToggles, GameCard, IkigaiDiagram, ResultsSummary"]
  R -. reuses .-> Shared
  Solo -. reuses .-> Shared
```

## Acceptance criteria

- Given a shared link opened on a new device, then the join step for that room is shown (IKI-26-R7).
- Given the phase changes on the server, then every client switches screen without a page load and the URL stays the same (IKI-26-R3).
- Given the built application, then the solo route loads without downloading the SignalR library (IKI-26-R9).
- Given the source tree, then `IkigaiDiagram` exists once and is imported by both solo and multiplayer views (IKI-26-R6).
- Given a component in a multiplayer view, then it reads match data only from the room store (IKI-26-R5).
- Given a phone-width screen, then every multiplayer screen is usable without horizontal scrolling (IKI-26-R10).

## Notes and open questions

- Out of scope: playing solo and multiplayer at the same time in one tab.
