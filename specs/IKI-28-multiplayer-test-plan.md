# IKI-28: Test plan

| Field | Value |
|---|---|
| Type | Task |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | multiplayer, solo, testing |
| Component | Web client (Vue), Game server |
| Depends on | IKI-14, IKI-16, IKI-34 |

## Summary

How the requirements in these tickets are verified: which kind of test covers which kind of requirement, and what must pass before release.

## User story

As a developer, I want every requirement tied to a test, so that changes cannot quietly break the rules of the game.

## Requirements (EARS)

- **IKI-28-R1** (Ubiquitous) Every EARS requirement in IKI-2 to IKI-27 and IKI-29 to IKI-40 shall be covered by at least one automated test or one named manual check, and each test shall cite the requirement id it covers.
- **IKI-28-R2** (Ubiquitous) The domain layer shall be tested with unit tests that need no server, store or network.
- **IKI-28-R3** (Ubiquitous) The hub shall be tested with integration tests that drive several in-memory SignalR clients through a whole match against a store emulator.
- **IKI-28-R4** (Ubiquitous) The Vue application shall have component tests for each shared component and end-to-end browser tests for a solo game and a 3-player match.
- **IKI-28-R5** (Ubiquitous) The shared rules that exist in both TypeScript and C# (regions, text cleaning) shall be tested against one shared file of cases.
- **IKI-28-R6** (Event-driven) When a pull request is opened, the pipeline shall run the unit, component and integration tests and block merging on failure.
- **IKI-28-R7** (Event-driven) When a release candidate is deployed to the test environment, the pipeline shall run the end-to-end tests and the accessibility checks.
- **IKI-28-R8** (Optional feature) Where a change touches the hub or the store, a load test for IKI-27 shall be run before release.

### Test levels

| Level | Tooling | Covers |
|---|---|---|
| Domain unit | xUnit | IKI-8, IKI-14, IKI-19 allocation, IKI-20 limits, IKI-21 vote rules, IKI-22 scoring |
| Client unit and component | Vitest, Vue Test Utils | IKI-3 to IKI-10, IKI-12, stores in IKI-26 |
| Hub integration | xUnit, ASP.NET Core test host, Cosmos DB emulator | IKI-16 to IKI-25 |
| End-to-end | Playwright, several browser contexts | IKI-2 to IKI-12, IKI-17 to IKI-24, IKI-26 |
| Accessibility | axe checks in Playwright, manual checklist | IKI-12 |
| Load | scripted SignalR clients | IKI-27 |
| Property | FsCheck, fast-check | Domain rules over generated inputs (IKI-44) |
| Mutation | Stryker.NET, StrykerJS | Strength of the tests above (IKI-43) |
| Proof | Z3 | Consistency of the rules themselves (IKI-45) |
| Specification analysis | Z3 | Conflicts, gaps, overlaps and dead rules in the requirements (IKI-46) |
| Generated cases | Z3 models run in xUnit and Vitest | Every decision-table row, boundary and error code (IKI-46) |

### Key scenarios

1. Solo Quick game, start to results, with undo, own card and friend round.
2. Three players: create, join, write, build, vote, reveal, scores, play again.
3. Eight players with the allocation and circle spread of IKI-19.
4. Player disconnects in each phase and returns; player disconnects and does not return.
5. Host leaves in Lobby, in Voting and in Reveal.
6. Forged commands: wrong phase, not host, another player's slot, another player's card, own-card vote.
7. Privacy capture: no hidden field reaches a device early.
8. Two server instances with Azure SignalR Service turned on (IKI-15-R13): deadlines fire once; events reach all players. With it turned off, a second instance is refused (IKI-15-R14).
9. Player counts 2, 3, 8, 9 and 16: variant, allocation and voting as in IKI-40; late joiner as spectator; match dropping to 2 and to 1.

## Diagram

```mermaid
flowchart LR
  PR([Pull request]) --> U["Domain unit tests"]
  PR --> CU["Client unit and component tests"]
  PR --> HI["Hub integration tests"]
  PR --> FZ["Frozen-test check, properties, proofs, mutation on changed code"]
  FZ --> Gate
  U --> Gate{All pass?}
  CU --> Gate
  HI --> Gate
  Gate -- no --> Block[Merge blocked]
  Gate -- yes --> Merge[Merge to main]
  Merge --> Dep["Deploy to test environment"]
  Dep --> E2E["End-to-end and accessibility tests"]
  E2E --> Rel{Pass?}
  Rel -- yes --> Prod["Approve release to production"]
  Rel -- no --> Fix[Fix and repeat]
  Dep -. hub or store changed .-> Load["Load test"]
  Load --> Rel
```

## Acceptance criteria

- Given the requirement ids in IKI-2 to IKI-27, then a traceability report lists at least one test or manual check for each (IKI-28-R1).
- Given the domain test project, then it runs with no network access (IKI-28-R2).
- Given the shared case file, then the TypeScript and C# region and text-cleaning tests both read it and pass (IKI-28-R5).
- Given a failing unit test on a pull request, then merging is blocked (IKI-28-R6).
- Given key scenarios 1 to 8, then each is automated or has a written manual procedure (IKI-28-R3, IKI-28-R4).

## Notes and open questions

- This ticket covers solo as well as multiplayer, since both ship in one application.
- Tests are written and frozen before implementation, then checked by mutation, as set out in IKI-42. Property tests, mutation testing and solver proofs are specified in the verification epic, IKI-41.
- The existing prototype `index.html` is the oracle for solo behaviour while the Vue version is built.
