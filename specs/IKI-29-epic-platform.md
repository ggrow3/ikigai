# IKI-29: Platform — Vue application, .NET backend, Azure, NoSQL

| Field | Value |
|---|---|
| Type | Epic |
| Epic | — |
| Status | To Do |
| Priority | Highest |
| Story points | Sum of children |
| Labels | platform |
| Component | Web client (Vue), Game server, Infrastructure |
| Depends on | — |

## Summary

The foundation both game epics stand on: a Vue and TypeScript web application, a .NET (C#) backend, both designed with domain-driven design from one domain model, low-cost hosting on Azure with the game server's own SignalR hub holding persistent connections, and a low-cost NoSQL store.

## User story

As the owner of the game, I want a small, cheap, well-structured platform, so that the game can grow from a prototype into a hosted product without a rewrite.

## Requirements (EARS)

- **IKI-29-R1** (Ubiquitous) The web client shall be a Vue 3 and TypeScript application built with Vite into static files, structured by the domain model in IKI-34 (IKI-30).
- **IKI-29-R2** (Ubiquitous) The backend shall be a .NET (C#) ASP.NET Core application structured by the domain model in IKI-34.
- **IKI-29-R3** (Ubiquitous) All production resources shall run on Azure and shall be created from infrastructure-as-code in the repository (IKI-31).
- **IKI-29-R4** (Ubiquitous) Persistent client connections shall be held by the game server's SignalR hub, with Azure SignalR Service as an option that configuration turns on for scale (IKI-15).
- **IKI-29-R5** (Ubiquitous) All persistent data shall be stored in one NoSQL database chosen for low cost at low traffic (IKI-32).
- **IKI-29-R6** (Ubiquitous) Players shall be identified anonymously, without accounts (IKI-33).
- **IKI-29-R7** (Ubiquitous) A developer shall be able to run the whole system on one machine without an Azure subscription.
- **IKI-29-R8** (Ubiquitous) Both the backend and the web client shall be designed with domain-driven design, sharing one ubiquitous language and one set of bounded contexts (IKI-34-R13).

## Diagram

```mermaid
flowchart TB
  subgraph Client
    Vue["Vue 3 + TypeScript app<br/>IKI-30"]
  end
  subgraph Backend[".NET backend"]
    DDD["Domain model<br/>IKI-34"]
    API["REST API and SignalR hub<br/>IKI-15"]
    ID["Anonymous identity<br/>IKI-33"]
  end
  subgraph Azure
    Infra["Infrastructure as code<br/>IKI-31"]
    Store[("NoSQL store<br/>IKI-32")]
  end
  Vue --> API
  API --> DDD
  API --> ID
  DDD --> Store
  Infra -. provisions .-> Store
  Infra -. hosts .-> API
  Infra -. hosts .-> Vue
  Solo["IKI-1 Solo game"] --> Vue
  Multi["IKI-13 Multiplayer"] --> Vue
  Multi --> API
```

## Acceptance criteria

- Given a fresh clone, when the documented local start command is run, then the Vue app, the backend and a store emulator start and a solo game and a 3-player match can be played (IKI-29-R7).
- Given an empty Azure subscription, when the provisioning steps in IKI-31 are followed, then a working environment exists with no manual portal steps (IKI-29-R3).
- All child stories IKI-30 to IKI-34 are Done.

## Notes and open questions

- Children: IKI-30, IKI-31, IKI-32, IKI-33, IKI-34, IKI-50, IKI-51, IKI-53, IKI-61.
- Suggested repository layout: `web/` (Vue), `server/` (.NET solution), `infra/` (Bicep), `specs/` (these tickets). The prototype `index.html` stays at the root as a behaviour reference until the Vue solo game passes its tests.
