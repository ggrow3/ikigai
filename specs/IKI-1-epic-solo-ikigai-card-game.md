# IKI-1: Solo Ikigai card game

| Field | Value |
|---|---|
| Type | Epic |
| Epic | — |
| Status | To Do |
| Priority | High |
| Story points | Sum of children |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-29 |

## Summary

A single-player card game in which the player sorts dealt cards and their own written cards into the four Ikigai circles and ends with a personal diagram. Its main game is the voyage (IKI-62), which asks about one circle at a time. It is delivered as part of the Vue web application (IKI-30), hosted on Azure (IKI-31), with games saved to the NoSQL store (IKI-32).

## User story

As a person reflecting on what to do with my time, I want to sort cards into what I love, what I am good at, what the world needs and what I can be paid for, so that I can see where they overlap.

## Requirements (EARS)

- **IKI-1-R1** (Ubiquitous) The solo game shall be a route of the Vue web application and shall not require an account.
- **IKI-1-R2** (Ubiquitous) The game shall model four circles: love, good, needs and paid.
- **IKI-1-R3** (Ubiquitous) The game shall save the player's game to the game store through the API described in IKI-11.
- **IKI-1-R4** (Event-driven) When the player finishes or leaves the deck, the game shall show the player's cards on a four-circle diagram.
- **IKI-1-R5** (Optional feature) Where a second person is present, the game shall let that person add cards about the player on the same device.
- **IKI-1-R6** (Unwanted behaviour) If the network is unavailable during play, then the game shall remain playable and shall save when the connection returns.

## Diagram

```mermaid
flowchart LR
  Start["Start screen<br/>IKI-2"] --> Play["Play cards<br/>IKI-3 to IKI-6"]
  Start --> Voyage["The voyage<br/>IKI-62"]
  Voyage --> Results
  Play --> Friend["Friend round<br/>IKI-7"]
  Friend --> Play
  Play --> Results["Results<br/>IKI-8 to IKI-10"]
  Results --> Play
  Results --> Start
  Play -. saved after every action .-> Store[("Game store<br/>IKI-11")]
  Store -. restored on load .-> Start
```

## Acceptance criteria

- Given a new visitor with no account, when they open the solo route, then they can play a full game (IKI-1-R1).
- Given a finished game, when results are shown, then all kept cards appear in a region of the diagram or in the summary (IKI-1-R2, IKI-1-R4).
- Given the network drops mid-game, when the player keeps three more cards and the network returns, then those cards are saved (IKI-1-R6).
- All child stories IKI-2 to IKI-12, IKI-54 to IKI-56 and IKI-62 are Done.

## Notes and open questions

- Children: IKI-2, IKI-3, IKI-4, IKI-5, IKI-6, IKI-7, IKI-8, IKI-9, IKI-10, IKI-11, IKI-12, IKI-54, IKI-55, IKI-56, IKI-62, and the withdrawn IKI-58 and IKI-59.
- IKI-62 was added on 2026-11-28, after Patience and Sweep. The solo game felt like a questionnaire: every screen was one card and four switches. The voyage asks one question at a time and shows the overlaps only at the end. Quick and Full stay, as "Classic sort".
- IKI-54 to IKI-56 were added on 2026-11-28 to make the solo game more entertaining: stakes while sorting, surprise, and a better ending. They are not in the prototype.
- IKI-58 and IKI-59 were added on 2026-11-28 as two more solo games that can be won or lost: Patience and Sweep. They are not in the prototype. Both were built, played and withdrawn the same day, as not fun. The two tickets are kept as the record.
- A working prototype of this behaviour exists as a single file, `index.html`, in the repository root. The child stories were written from that prototype's observed behaviour, so it is the reference for wording, numbers and layout. The prototype stores games in the browser only; that is replaced by IKI-11.
- The domain rules in these stories belong to the Reflection context of the domain model (IKI-34).
- Out of scope: online play (see IKI-13).
