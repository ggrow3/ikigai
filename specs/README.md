# Ikigai — specification tickets

Jira-style tickets for the Ikigai card game, kept as Markdown, one file per ticket. Project key: `IKI`. Nothing here has been created in Jira.

Each ticket has the same sections: a field table, Summary, User story, Requirements (EARS), Diagram (mermaid), Acceptance criteria, and Notes and open questions. Requirement ids take the form `IKI-<ticket>-R<n>` and acceptance criteria cite them.

## What is being built

- **Solo game** — sort dealt cards and your own cards into the four circles and see your Ikigai. A working single-file prototype exists at `../index.html`; these tickets respecify it as part of a Vue application.
- **Online multiplayer** — 3 to 8 players in the standard game, with variants for 2 and for 9 to 16 (IKI-40), write Ikigai cards about each other, build their own Ikigai from the cards they like most, vote on the funniest and most accurate, and score.
- **Platform** — Vue 3 and TypeScript client, .NET (C#) backend designed with domain-driven design, low-cost Azure hosting (the server's own SignalR hub on one B1 App Service plan, about 13 US dollars a month; Azure SignalR Service is an option for scale), Cosmos DB serverless for storage.
- **Print-and-play** — printable cards, play mats, score sheet and rules for playing in person.
- **Verification** — tests frozen before implementation, mutation testing with Stryker.NET and StrykerJS, property tests with FsCheck, and Z3 used three ways: proving rules, analysing the specification for conflicts and gaps, and generating test cases.

## Index

| Key | Type | Title | Epic | Status | Points |
|---|---|---|---|---|---|
| [IKI-1](IKI-1-epic-solo-ikigai-card-game.md) | Epic | Solo Ikigai card game | — | To Do | — |
| [IKI-2](IKI-2-start-screen-and-game-modes.md) | Story | Start screen and game modes | IKI-1 | To Do | 2 |
| [IKI-3](IKI-3-deck-building-and-dealing.md) | Story | Deck building and dealing | IKI-1 | To Do | 3 |
| [IKI-4](IKI-4-sorting-a-deck-card-into-circles.md) | Story | Sorting a deck card into circles | IKI-1 | To Do | 3 |
| [IKI-5](IKI-5-prompt-cards-and-own-cards.md) | Story | Prompt cards and write-your-own cards | IKI-1 | To Do | 3 |
| [IKI-6](IKI-6-undo-and-finish-early.md) | Story | Undo and finish early | IKI-1 | To Do | 2 |
| [IKI-7](IKI-7-friend-round-pass-and-play.md) | Story | Friend round (pass-and-play) | IKI-1 | To Do | 5 |
| [IKI-8](IKI-8-region-model.md) | Story | Region model | IKI-1 | To Do | 3 |
| [IKI-9](IKI-9-results-diagram-and-region-selection.md) | Story | Results diagram and region selection | IKI-1 | To Do | 5 |
| [IKI-10](IKI-10-results-summary-and-empty-states.md) | Story | Results summary and empty states | IKI-1 | To Do | 3 |
| [IKI-11](IKI-11-save-restore-export-import.md) | Story | Save, restore, export and import | IKI-1 | To Do | 5 |
| [IKI-12](IKI-12-accessibility-keyboard-responsive-print.md) | Story | Accessibility, keyboard, responsive layout and print | IKI-1 | To Do | 3 |
| [IKI-13](IKI-13-epic-online-multiplayer.md) | Epic | Online multiplayer | — | To Do | — |
| [IKI-14](IKI-14-multiplayer-rules-and-round-structure.md) | Story | Multiplayer rules and round structure | IKI-13 | To Do | 5 |
| [IKI-15](IKI-15-architecture-signalr-on-azure.md) | Story | Architecture — SignalR hub on Azure | IKI-13 | To Do | 5 |
| [IKI-16](IKI-16-hub-message-contract.md) | Story | Hub message contract | IKI-13 | To Do | 5 |
| [IKI-17](IKI-17-create-and-join-a-room.md) | Story | Create and join a room | IKI-13 | To Do | 5 |
| [IKI-18](IKI-18-lobby-and-host-controls.md) | Story | Lobby and host controls | IKI-13 | To Do | 3 |
| [IKI-19](IKI-19-writing-round.md) | Story | Writing round — cards for the other players | IKI-13 | To Do | 8 |
| [IKI-20](IKI-20-building-round.md) | Story | Building round — choose cards into your circles | IKI-13 | To Do | 5 |
| [IKI-21](IKI-21-voting-round.md) | Story | Voting round — funniest and most accurate | IKI-13 | To Do | 5 |
| [IKI-22](IKI-22-scoring-and-leaderboard.md) | Story | Scoring and leaderboard | IKI-13 | To Do | 3 |
| [IKI-23](IKI-23-reveal-and-final-results.md) | Story | Reveal and final results | IKI-13 | To Do | 5 |
| [IKI-24](IKI-24-timers-disconnects-and-reconnection.md) | Story | Timers, disconnects and reconnection | IKI-13 | To Do | 8 |
| [IKI-25](IKI-25-server-authority-validation-privacy-safety.md) | Story | Server authority, validation, privacy and content safety | IKI-13 | To Do | 5 |
| [IKI-26](IKI-26-client-integration.md) | Story | Multiplayer client in the Vue application | IKI-13 | To Do | 8 |
| [IKI-27](IKI-27-non-functional-requirements.md) | Story | Non-functional requirements | IKI-13 | To Do | 5 |
| [IKI-28](IKI-28-multiplayer-test-plan.md) | Task | Test plan | IKI-13 | To Do | 5 |
| [IKI-29](IKI-29-epic-platform.md) | Epic | Platform — Vue, .NET, Azure, NoSQL | — | To Do | — |
| [IKI-30](IKI-30-vue-application-structure.md) | Story | Vue application structure | IKI-29 | To Do | 8 |
| [IKI-31](IKI-31-azure-infrastructure.md) | Story | Azure infrastructure — diagram and how to create it | IKI-29 | To Do | 8 |
| [IKI-32](IKI-32-nosql-data-store.md) | Story | NoSQL data store | IKI-29 | To Do | 5 |
| [IKI-33](IKI-33-anonymous-player-identity.md) | Story | Anonymous player identity | IKI-29 | To Do | 5 |
| [IKI-34](IKI-34-domain-model-ddd.md) | Story | Domain model — DDD and class diagrams | IKI-29 | To Do | 8 |
| [IKI-35](IKI-35-epic-print-and-play.md) | Epic | Print-and-play edition | — | To Do | — |
| [IKI-36](IKI-36-printable-card-sheets.md) | Story | Printable card sheets | IKI-35 | To Do | 5 |
| [IKI-37](IKI-37-printable-play-mat-and-score-sheet.md) | Story | Printable play mat and score sheet | IKI-35 | To Do | 3 |
| [IKI-38](IKI-38-in-person-rules-sheet.md) | Story | In-person rules sheet | IKI-35 | To Do | 3 |
| [IKI-39](IKI-39-print-options-and-custom-cards.md) | Story | Print options and custom cards | IKI-35 | To Do | 5 |
| [IKI-40](IKI-40-player-count-variants.md) | Story | Player-count variants | IKI-13 | To Do | 8 |
| [IKI-41](IKI-41-epic-verification.md) | Epic | Verification — frozen tests, mutation, properties and proofs | — | To Do | — |
| [IKI-42](IKI-42-test-freeze-workflow.md) | Story | Test-freeze workflow | IKI-41 | To Do | 5 |
| [IKI-43](IKI-43-mutation-testing-stryker.md) | Story | Mutation testing with Stryker.NET and StrykerJS | IKI-41 | To Do | 5 |
| [IKI-44](IKI-44-property-based-testing-fscheck.md) | Story | Property-based testing with FsCheck | IKI-41 | To Do | 5 |
| [IKI-45](IKI-45-formal-verification-z3.md) | Story | Formal verification of the rules with Z3 | IKI-41 | To Do | 8 |
| [IKI-46](IKI-46-spec-analysis-and-test-generation-z3.md) | Story | Specification analysis and test generation with Z3 | IKI-41 | To Do | 8 |
| [IKI-47](IKI-47-ears-to-smt-conversion-and-z3-usage.md) | Story | How Z3 is used, and how EARS is converted to SMT | IKI-41 | To Do | 8 |
| [IKI-48](IKI-48-ai-drafted-formalisation.md) | Story | AI-drafted formalisation of EARS requirements | IKI-41 | To Do | 5 |
| [IKI-49](IKI-49-spec-tools-ears-translator-and-z3-validator.md) | Story | Specification tools: EARS translator application, Z3 validator and visualiser | IKI-41 | In Progress | 8 |
| [IKI-50](IKI-50-dynamic-rule-sets.md) | Story | Dynamic rule sets injected into the game | IKI-29 | To Do | 5 |
| [IKI-51](IKI-51-fast-ui-feedback-delivery-slices.md) | Story | Fast UI feedback — delivery slices, demo mode and previews | IKI-29 | To Do | 5 |
| [IKI-52](IKI-52-ears-translator-standalone-project.md) | Story | EARS translator as a standalone project with its own visualiser | IKI-41 | In Progress | 5 |
| [IKI-53](IKI-53-visual-design-tokens-and-style-guide.md) | Story | Visual design — tokens, style guide and review | IKI-29 | To Do | 5 |
| [IKI-54](IKI-54-duels-second-look-and-final-cut.md) | Story | Stakes while sorting — duels, a second look and the final cut | IKI-1 | To Do | 5 |
| [IKI-55](IKI-55-card-of-the-day-themes-and-rare-cards.md) | Story | Surprise — card of the day, themed decks and rare cards | IKI-1 | To Do | 8 |
| [IKI-56](IKI-56-reading-sentence-then-and-now-picture.md) | Story | An ending worth reaching — reading, ikigai sentence, then and now, picture | IKI-1 | To Do | 8 |
| [IKI-57](IKI-57-introductions.md) | Story | Introductions — questions for players who do not know each other | IKI-13 | To Do | 8 |
| [IKI-58](IKI-58-patience.md) | Story | Patience — a solo game you can win or lose (withdrawn) | IKI-1 | Withdrawn | — |
| [IKI-59](IKI-59-sweep.md) | Story | Sweep — a solo game of hidden cards and doubts (withdrawn) | IKI-1 | Withdrawn | — |
| [IKI-60](IKI-60-anti-ikigai.md) | Story | Anti-ikigai — cards for what a player hates, is bad at, is not needed for and would not be paid for | IKI-13 | To Do | 8 |
| [IKI-61](IKI-61-directions-for-each-game-mode.md) | Story | Directions for each way of playing | IKI-29 | To Do | 3 |
| [IKI-62](IKI-62-the-voyage.md) | Story | The voyage — four islands, one question at a time | IKI-1 | To Do | 8 |
| [IKI-63](IKI-63-motion-between-screens.md) | Story | Motion between screens | IKI-29 | To Do | 3 |

Story points total 298 across 56 stories and tasks. IKI-58 and IKI-59 are withdrawn and not counted.

**Order of work:** follow the delivery slices in IKI-51, which put something visible in the browser at every step.

## Where to find the main diagrams

| Diagram | Ticket |
|---|---|
| Class diagrams: Shared Kernel and Reflection, Match, layers of the server and of the client | IKI-34 |
| DDD context map | IKI-34 |
| Azure infrastructure diagram and provisioning steps | IKI-31 |
| Runtime architecture and SignalR negotiate sequence | IKI-15 |
| Match state machine | IKI-14 |
| What happens for each number of players | IKI-40 |
| Verification layers and how they connect | IKI-41 |
| Test-freeze life cycle and pull request checks | IKI-42 |
| Mutation testing flow | IKI-43 |
| Property testing and model-based testing | IKI-44 |
| Solver proof flow and its link to code | IKI-45 |
| Specification analysis and test generation flows | IKI-46 |
| EARS-to-SMT conversion pipeline and how Z3 is queried | IKI-47 |
| AI drafting, automatic checks and human approval | IKI-48 |
| EARS application, Z3 validator stages and visualiser | IKI-49 |
| Rule set interface and how a rule set is validated before use | IKI-50 |
| Delivery slices, demo mode and the feedback loop | IKI-51 |
| How Ikigai uses the standalone EARS translator and its visualiser | IKI-52 |
| How tokens, the style guide and review keep the screens consistent | IKI-53 |
| Data model (entity relationship) and concurrency sequence | IKI-32 |
| Hub contract types | IKI-16 |
| Vue layer dependencies, stores and use cases | IKI-30 |
| Tabletop game flow | IKI-38 |
| The stages of a voyage | IKI-62 |
| A decision at an island and its moves | IKI-63 |

## Suggested build order

```mermaid
flowchart LR
  subgraph P["Platform IKI-29"]
    I34["IKI-34 Domain model"]
    I30["IKI-30 Vue app"]
    I53["IKI-53 Visual design"]
    I61["IKI-61 Directions"]
    I63["IKI-63 Motion"]
    I32["IKI-32 NoSQL store"]
    I33["IKI-33 Identity"]
    I31["IKI-31 Azure infrastructure"]
  end
  subgraph S["Solo IKI-1"]
    S1["IKI-8 Regions"]
    S2["IKI-2 to IKI-7 Play"]
    S3["IKI-9, IKI-10 Results"]
    S4["IKI-11 Save"]
    S5["IKI-12 Accessibility"]
    S6["IKI-54 to IKI-56 Stakes, surprise and the ending"]
    S7["IKI-62 The voyage"]
  end
  subgraph M["Multiplayer IKI-13"]
    M1["IKI-14 Rules"]
    M2["IKI-15, IKI-16 Architecture and contract"]
    M3["IKI-17, IKI-18 Rooms and lobby"]
    M4["IKI-19 to IKI-21, IKI-40, IKI-57, IKI-60 Rounds, group sizes, introductions and anti-ikigai"]
    M5["IKI-22, IKI-23 Scoring and reveal"]
    M6["IKI-24, IKI-25 Resilience and safety"]
    M7["IKI-26 Client"]
    M8["IKI-27, IKI-28 Quality"]
  end
  subgraph V["Verification IKI-41"]
    VC["IKI-47, IKI-48 EARS to SMT conversion, AI-drafted"]
    V0["IKI-46 Z3 spec analysis and test generation"]
    V1["IKI-45 Z3 proofs of the rules"]
    V2["IKI-42 Test freeze"]
    V3["IKI-44 FsCheck properties"]
    V4["IKI-43 Stryker mutation"]
  end
  subgraph R["Print IKI-35"]
    R1["IKI-39 Options"]
    R2["IKI-36, IKI-37 Sheets and mats"]
    R3["IKI-38 Rules sheet"]
  end
  S1 --> I34
  M1 --> VC
  VC --> V0
  V0 --> V1
  V0 --> V2
  M1 --> V1
  V1 --> V3
  I34 --> V3
  V2 --> V3
  V3 --> V4
  V2 --> M3
  V2 --> S2
  M1 --> I34
  I34 --> I30
  I34 --> I32
  I32 --> I33
  I32 --> I31
  I30 --> S2
  S1 --> S3
  S2 --> S3
  I33 --> S4
  S3 --> S5
  S4 --> S6
  S5 --> S6
  S6 --> S7
  S7 --> I63
  I34 --> M2
  I31 --> M2
  M2 --> M3
  I33 --> M3
  M3 --> M4
  M4 --> M5
  M2 --> M6
  I30 --> M7
  M5 --> M7
  M6 --> M8
  M7 --> M8
  I30 --> R1
  I30 --> I61
  S3 --> R2
  R1 --> R2
  M5 --> R3
```

## EARS key

Requirements use the Easy Approach to Requirements Syntax. Each is tagged with its pattern.

| Pattern | Template | Example |
|---|---|---|
| Ubiquitous | The *system* shall *response*. | The game shall model four circles. |
| Event-driven | **When** *trigger*, the *system* shall *response*. | When the player keeps the card, the game shall store it. |
| State-driven | **While** *state*, the *system* shall *response*. | While no circle is selected, the game shall disable Keep. |
| Optional feature | **Where** *feature is included*, the *system* shall *response*. | Where card backs are turned on, the application shall add a back sheet. |
| Unwanted behaviour | **If** *trigger*, **then** the *system* shall *response*. | If a save fails, then the client shall retry. |
| Complex | Combinations of the above. | While in Voting, when a player casts a vote, the server shall record it. |

Rule requirements are also converted to SMT formulas and checked with the Z3 solver. Each pattern has one fixed formula shape, set out in IKI-47. The translator and the validator are a separate project in its own repository, in a folder named `ears` beside this one, and Ikigai's formal spec, scripts and MCP server in `verification/` (IKI-49); run `verification/validate.ps1` after changing a ticket. A language model drafts each requirement's logic and a person approves it (IKI-48).

## Glossary

The full ubiquitous language is in IKI-34. In brief:

| Term | Meaning |
|---|---|
| Circle | One of love, good, needs, paid |
| Region | The named area for a combination of circles, such as Passion or Ikigai |
| Card | A short statement, at most 80 characters, about a person |
| Room | A group of up to 16 players identified by a room code |
| Match | One pass through Writing, Building, Voting, Reveal and Scores |
| Author, Subject | Who wrote a card; who it is about |
| Hand, Board | The cards written about a player; the ones they chose |

## Decisions still open

Each ticket lists its own open questions. The ones that affect several tickets:

1. Choice limit of half the hand, and both vote types on every board (IKI-14).
2. Point values (IKI-22).
3. Custom domain, region, and whether a `dev` environment in Azure is needed (IKI-31).
4. When to turn on Azure SignalR Service or move to a plan of its own; the connection alert in IKI-27-R4 is the trigger (IKI-15, IKI-31).
5. Cosmos DB serverless versus the cheaper but more limited Table Storage (IKI-32).
6. Whether players can carry their identity to another device (IKI-11, IKI-33).
