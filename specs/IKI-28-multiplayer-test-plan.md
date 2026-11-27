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

### Screen tests with Playwright

- **IKI-28-R9** (Ubiquitous) The screens shall be tested with Playwright as player journeys, each one a path a player really takes from a first screen to a result, and the journeys in the screen journeys table shall all be automated.
- **IKI-28-R10** (Ubiquitous) A multiplayer journey shall play every player in one test, each in a browser context of its own.
- **IKI-28-R11** (Ubiquitous) Journey tests shall find elements by their role and visible name, as a player or a screen reader would, and shall not find them by CSS class, element id or position.
- **IKI-28-R12** (Event-driven) When a screen has an entry in the gallery (IKI-51-R10) and its look has been accepted in a preview, the journeys that pass through that screen shall be written, before the server half of its ticket is started.
- **IKI-28-R13** (Ubiquitous) Journey tests shall run against the client in demo mode on every pull request, and against the deployed test environment for each release candidate (IKI-28-R7).
- **IKI-28-R14** (Ubiquitous) Each journey shall run the axe accessibility checks on every screen it reaches, and the solo journey and the 3-player journey shall each also be run using the keyboard only.
- **IKI-28-R15** (Ubiquitous) The results diagram shall be compared with a saved image for each of the cases in the diagram images table, at phone, tablet and desktop widths and in the light and dark themes.
- **IKI-28-R16** (Unwanted behaviour) If a rendered diagram differs from its saved image by more than the allowed difference, then the test shall fail and shall attach the saved image, the new image and the difference between them.
- **IKI-28-R17** (Event-driven) When a saved image is replaced, the change shall be made in a test-only pull request that shows the old and the new image and is approved by a person (IKI-42-R13).
- **IKI-28-R18** (Ubiquitous) Saved images shall be made and compared in one fixed browser and operating system image, so that a difference in font rendering between machines does not fail the test.
- **IKI-28-R19** (Ubiquitous) A rule that a domain unit test or a component test can prove shall not be given a journey test of its own.

### Test levels

| Level | Tooling | Covers |
|---|---|---|
| Domain unit | xUnit | IKI-8, IKI-14, IKI-19 allocation, IKI-20 limits, IKI-21 vote rules, IKI-22 scoring |
| Client unit and component | Vitest, Vue Test Utils | IKI-3 to IKI-10, IKI-12, stores in IKI-26 |
| Hub integration | xUnit, ASP.NET Core test host, Cosmos DB emulator | IKI-16 to IKI-25 |
| End-to-end | Playwright journeys, one browser context per player (IKI-28-R9) | IKI-2 to IKI-12, IKI-17 to IKI-24, IKI-26 |
| Diagram images | Playwright screenshot comparison (IKI-28-R15) | IKI-9, IKI-10 |
| Accessibility | axe checks in Playwright, manual checklist | IKI-12 |
| Load | scripted SignalR clients | IKI-27 |
| Property | FsCheck, fast-check | Domain rules over generated inputs (IKI-44) |
| Mutation | Stryker.NET, StrykerJS | Strength of the tests above (IKI-43) |
| Proof | Z3 | Consistency of the rules themselves (IKI-45) |
| Specification analysis | Z3 | Conflicts, gaps, overlaps and dead rules in the requirements (IKI-46) |
| Generated cases | Z3 models run in xUnit and Vitest | Every decision-table row, boundary and error code (IKI-46) |

### Screen journeys

| Journey | Players | Covers |
|---|---|---|
| Solo Quick game from the start screen to results, with an own card and an undo | 1 | IKI-2 to IKI-6, IKI-9, IKI-10 |
| Solo game with a friend round | 1 | IKI-7 |
| Close the tab mid-game, reopen, continue; export and import | 1 | IKI-11 |
| Three-player match from create and join to scores, then play again | 3 | IKI-17 to IKI-23 |
| Two-player match | 2 | IKI-40 |
| A player drops in Building and returns to their seat | 3 | IKI-24 |
| The host leaves in the lobby and the host role moves on | 3 | IKI-18, IKI-24 |
| A wrong room code, a taken name and a full room, each with its message | 2 | IKI-17 |
| Solo game and three-player match by keyboard only | 1 and 3 | IKI-12 |
| Solo game at phone width | 1 | IKI-12 |

### Diagram images

| Case | What it shows |
|---|---|
| Empty | No card kept; the empty state of IKI-10 |
| One card in each single circle | The four outer regions |
| A card in every one of the 15 regions | Every count in its place, and the Ikigai centre |
| A region selected | The highlight and the region panel of IKI-9 |
| Long card text and a count of two digits | Nothing overflows its region |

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
  PR --> SJ["Screen journeys and diagram images, in demo mode"]
  SJ --> Gate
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
- Given the three-player journey, then one test run opens three browser contexts, and each player sees only their own hand (IKI-28-R10).
- Given the journey test files, then a lint rule fails the build for a locator that uses a CSS class, an element id or an nth-child position (IKI-28-R11).
- Given a button restyled and moved but still named "Start match", then every journey still passes (IKI-28-R11).
- Given a pull request, then the journeys run against demo mode with no server started (IKI-28-R13).
- Given a screen with a contrast failure, then the journey that reaches it fails and names the element (IKI-28-R14).
- Given a diagram whose centre label has moved by ten pixels, then the image test fails and the report shows the saved image, the new one and the difference (IKI-28-R15, IKI-28-R16).
- Given a saved image changed in a pull request that also changes a component, then the pipeline asks for the pull request to be split (IKI-28-R17, IKI-42-R6).
- Given the scoring rules, then no journey test asserts a point value that the domain tests already assert (IKI-28-R19).

## Notes and open questions

- This ticket covers solo as well as multiplayer, since both ship in one application.
- Tests are written and frozen before implementation, then checked by mutation, as set out in IKI-42. Screen journeys and diagram images are the exception: they are written once the screen has been seen and accepted (IKI-28-R12, IKI-42-R19), because a test written before a screen exists has to guess its names and layout. They are frozen from then on like any other test. Property tests, mutation testing and solver proofs are specified in the verification epic, IKI-41.
- The existing prototype `index.html` is the oracle for solo behaviour while the Vue version is built.
- The journeys are kept few on purpose, ten in the table. Browser tests are the slowest and the most easily broken kind, so each should earn its place as a path a player takes; rules belong in the faster tests (IKI-28-R19).
- Image comparison is used for the diagram only. It is the one part of the game where being right means looking right, and where a logic test cannot tell. Comparing whole screens would fail on every wording or spacing change.
- Open question: the allowed difference for IKI-28-R16. A small tolerance, for example 0.1 percent of pixels, is assumed until the first images show what anti-aliasing needs.
