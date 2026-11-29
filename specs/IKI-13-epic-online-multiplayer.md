# IKI-13: Online multiplayer

| Field | Value |
|---|---|
| Type | Epic |
| Epic | — |
| Status | To Do |
| Priority | High |
| Story points | Sum of children |
| Labels | multiplayer |
| Component | Web client (Vue), Game server |
| Depends on | IKI-29, IKI-8, IKI-9 |

## Summary

A party mode for groups on their own devices: 3 to 8 players in the standard game, with variants for 2 and for 9 to 16 (IKI-40). Players write Ikigai cards about each other, each player builds their own Ikigai from the cards they like most, everyone votes on the funniest and most accurate cards, and authors score when their cards are chosen and voted for. Real-time play uses SignalR over WebSockets on Azure.

## User story

As a group of friends, we want to describe each other's Ikigai and see whose cards land, so that we learn something about each other and have fun doing it.

## Requirements (EARS)

- **IKI-13-R1** (Ubiquitous) The multiplayer mode shall support 2 to 16 players per room, each on their own device, with 3 to 8 as the standard game and variants for other sizes (IKI-40).
- **IKI-13-R2** (Ubiquitous) The multiplayer mode shall run a match as the ordered phases Lobby, Writing, Building, Voting, Reveal and Scores (IKI-14).
- **IKI-13-R3** (Ubiquitous) The game server shall be the single authority for match state, and clients shall only send requests to change it (IKI-25).
- **IKI-13-R4** (Ubiquitous) The client and server shall communicate over a SignalR hub using the WebSocket transport (IKI-15).
- **IKI-13-R5** (Ubiquitous) The multiplayer mode shall not require an account.
- **IKI-13-R6** (Event-driven) When a match ends, the game shall show every player's Ikigai diagram and a leaderboard (IKI-23).

## Diagram

```mermaid
flowchart LR
  subgraph Design
    R["IKI-14 Rules"]
    A["IKI-15 Architecture"]
    C["IKI-16 Hub contract"]
  end
  subgraph Play
    J["IKI-17 Create and join"] --> L["IKI-18 Lobby"]
    L --> W["IKI-19 Writing"]
    W --> B["IKI-20 Building"]
    B --> V["IKI-21 Voting"]
    V --> RV["IKI-23 Reveal"]
    V --> S["IKI-22 Scoring"]
    S --> RV
  end
  subgraph Quality
    T["IKI-24 Timers and reconnects"]
    Sec["IKI-25 Authority and safety"]
    N["IKI-27 Non-functional"]
    Q["IKI-28 Test plan"]
  end
  Design --> Play
  I["IKI-26 Client integration"] --> Play
  Play --> Quality
```

## Acceptance criteria

- Given four players on four devices, when they play a match from room creation to scores, then each sees their own diagram, everyone's diagrams, and one leaderboard (IKI-13-R1, IKI-13-R2, IKI-13-R6).
- Given a client sends a request that the rules do not allow, then the state is unchanged for every player (IKI-13-R3).
- All child stories IKI-14 to IKI-28, IKI-40, IKI-57 and IKI-60 are Done.

## Notes and open questions

- Children: IKI-14 to IKI-28, IKI-40, IKI-57 and IKI-60.
- The user story speaks of friends. A room of people who do not know each other can turn on Introductions (IKI-57).
- The match rules live in the Match context of the domain model (IKI-34).
- Out of scope for this epic: public matchmaking, spectators other than late joiners (IKI-40-R17), chat, accounts, native apps.
