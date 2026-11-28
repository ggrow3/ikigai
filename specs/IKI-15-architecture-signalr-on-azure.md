# IKI-15: Architecture — SignalR hub on Azure

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Highest |
| Story points | 5 |
| Labels | multiplayer, architecture |
| Component | Game server |
| Depends on | IKI-30, IKI-31, IKI-32, IKI-34 |

## Summary

Defines the runtime architecture for multiplayer: a Vue and TypeScript client, a .NET (C#) ASP.NET Core game server whose SignalR hub holds the persistent WebSocket connections itself, and match state persisted to the NoSQL store. This is the low-cost setup: one server instance and no paid connection service. Azure SignalR Service can be turned on later by configuration when the game outgrows one instance. The server is layered according to the domain model in IKI-34.

## User story

As a developer, I want one agreed architecture, so that client, server and infrastructure work can proceed in parallel.

## Requirements (EARS)

- **IKI-15-R1** (Ubiquitous) The game server shall be an ASP.NET Core application exposing one SignalR hub at `/hubs/match` and the REST API under `/api`.
- **IKI-15-R2** (Ubiquitous) The client shall connect with the `@microsoft/signalr` library using the WebSocket transport and automatic reconnect.
- **IKI-15-R3** (Unwanted behaviour) If a WebSocket connection cannot be established, then the client shall fall back to the transports SignalR negotiates and shall tell the player if none succeeds.
- **IKI-15-R4** (Ubiquitous) The game server shall be organised in domain, application and infrastructure layers, with the hub and REST controllers as thin adapters that call application command handlers (IKI-34).
- **IKI-15-R5** (Ubiquitous) The game server shall add each connection to a SignalR group named after its room code and shall send room-wide events to that group only.
- **IKI-15-R6** (Ubiquitous) The game server shall send information that is private to one player (their writing slots, their hand) to that player's connection only.
- **IKI-15-R7** (Event-driven) When an application command changes a room, the server shall persist the room document before broadcasting the resulting events.
- **IKI-15-R8** (Ubiquitous) The game server shall hold every client's persistent connection itself, in its own SignalR hub, and production shall run exactly one server instance.
- **IKI-15-R10** (Event-driven) When the client calls the hub's negotiate endpoint, the game server shall say where to connect, and the client library shall connect there with no client code specific to where connections are held.
- **IKI-15-R11** (Ubiquitous) The game server shall be stateless between commands so that any instance can handle any command for any room.
- **IKI-15-R12** (Optional feature) Where the server runs locally for development, it shall host the same hub and shall need no Azure resource.
- **IKI-15-R13** (Optional feature) Where Azure SignalR Service is turned on by configuration, the service shall hold the client connections in Default mode and the negotiate step shall send clients to it, with no change to hub code or client code.
- **IKI-15-R14** (Unwanted behaviour) If more than one server instance is configured while Azure SignalR Service is turned off, then the server shall refuse to start and shall say that room events would not reach players on another instance.
- **IKI-15-R15** (Ubiquitous) The game server shall accept browser calls and hub connections only from the web client's own addresses.
- **IKI-15-R9** (Ubiquitous) The game server shall hold no match state that cannot be rebuilt from the NoSQL store.

## Diagram

```mermaid
flowchart TB
  subgraph Browser
    V["Vue app<br/>views, Pinia stores"]
    SC["SignalR client"]
    V --> SC
  end
  subgraph Server["ASP.NET Core game server"]
    Hub["MatchHub adapter"]
    Api["REST controllers adapter"]
    App["Application layer<br/>command handlers"]
    Dom["Domain layer<br/>Room, Match, SoloGame"]
    Repo["Infrastructure<br/>repositories, clock, id generator"]
    Hub --> App
    Api --> App
    App --> Dom
    App --> Repo
  end
  DB[("NoSQL store<br/>Cosmos DB")]
  ASRS["Azure SignalR Service<br/>off by default, on for scale"]
  SC -- "first: negotiate over HTTPS" --> Hub
  SC -- "then: WebSocket" --> Hub
  SC -. "only when turned on" .-> ASRS
  ASRS -. "server connections" .-> Hub
  V -- "HTTPS /api" --> Api
  Repo --> DB
```

```mermaid
sequenceDiagram
  participant C as TypeScript client
  participant S as Game server
  C->>S: POST /hubs/match/negotiate with the player token
  S-->>C: Connect here, transports offered
  C->>S: Open WebSocket to /hubs/match
  S->>S: Add connection to the room's group
  C->>S: Invoke hub command
  S-->>C: Result to caller
  S-->>C: Events to the room's group
```

```mermaid
sequenceDiagram
  participant C as Vue client
  participant H as MatchHub
  participant A as Command handler
  participant D as Room aggregate
  participant R as Room repository
  C->>H: Invoke command
  H->>A: Command with caller's player id
  A->>R: Load room by code
  A->>D: Apply command
  D-->>A: Domain events or rule violation
  A->>R: Save with version check
  A-->>H: Events to publish
  H-->>C: Result to caller
  H-->>C: Events to room group
```

## Acceptance criteria

- Given a running server, then `/hubs/match` accepts a WebSocket connection and `/api/health` returns 200 (IKI-15-R1).
- Given WebSockets are blocked on a test network, then the client still connects by a fallback transport or shows a clear message (IKI-15-R3).
- Given two rooms, when an event is raised in one, then no client in the other receives it (IKI-15-R5).
- Given a player's hand is dealt, then a network capture on another player's device shows no card text from that hand (IKI-15-R6).
- Given the server process is restarted mid-match, when players reconnect, then the match resumes in the same phase with the same data (IKI-15-R7, IKI-15-R9).
- Given a deployed environment, then a browser's WebSocket is open to the game server host and the environment holds no Azure SignalR Service resource (IKI-15-R8, IKI-15-R10).
- Given Azure SignalR Service turned on and two server instances, when players in one room are served by different instances, then all of them receive every room event (IKI-15-R11, IKI-15-R13).
- Given Azure SignalR Service turned off and an instance count of two, when the server starts, then it stops with a message naming the reason (IKI-15-R14).
- Given a page served from another address, when it calls the API or the hub, then the browser is refused (IKI-15-R15).
- Given the client source, then it contains no Azure-specific connection code beyond the hub URL (IKI-15-R10).
- Given a developer machine with no Azure resource, then a full match can be played locally (IKI-15-R12).

## Notes and open questions

- The backend is .NET (C#). The server holds the connections itself because that costs nothing beyond the App Service plan, whereas one Standard unit of Azure SignalR Service is about 48 US dollars a month. TypeScript clients use the standard `@microsoft/signalr` package either way.
- One instance on a Basic plan is limited in how many WebSocket connections it can hold (350 on the published limits table when this was written; confirm for the plan in use). That is about 40 rooms of 8 players. IKI-27-R4 raises an alert before the limit is reached, and turning on Azure SignalR Service (IKI-15-R13) is the answer to that alert.
- When Azure SignalR Service is turned on, Default mode is used, because the rules run in a hub with strongly typed methods.
- With one instance, group membership and broadcasts stay inside the server process. With the service turned on they go through the service, so they work across instances without a separate backplane. The server stays stateless between commands in both cases (IKI-15-R11), so a restart loses no match.
- For IKI-15-R13 the server turns Azure SignalR Service on when the setting `SignalR:Endpoint` gives its address, and signs in to it with its managed identity. This path has not been run against a real service yet. One thing is known to be missing for more than one instance: the server remembers which connection belongs to which player in its own memory, so the second-tab rule (IKI-24-R12) and the marking of a player as gone (IKI-24-R4) only see the connections of one instance. That must be moved into the store before a second instance is turned on.
- For IKI-15-R15 the allowed addresses are the setting `Cors:Origins`. The templates set it to the address of the environment's Static Web App (IKI-31).
- Behind Azure's front end the caller's own network address arrives in a forwarded header. The setting `Server:BehindProxy` makes the server read it, so that the limit of IKI-33-R7 counts each caller and not the front end.
- Out of scope: more than one region.
