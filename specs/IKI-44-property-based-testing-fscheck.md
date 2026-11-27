# IKI-44: Property-based testing with FsCheck

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | verification, testing, properties |
| Component | Game server, Web client (Vue) |
| Depends on | IKI-28, IKI-34, IKI-42 |

## Summary

Example tests check the cases someone thought of. Property-based tests state a rule that must hold for every input, and FsCheck generates hundreds of random inputs to try to break it, then shrinks any failure to the smallest input that still fails. This ticket lists the properties the domain must satisfy.

## User story

As a developer, I want the rules checked against inputs I would never think to write, so that edge cases are found by the machine and not by players.

## Requirements (EARS)

### Tooling

- **IKI-44-R1** (Ubiquitous) Domain properties shall be written with FsCheck and its xUnit integration in the project `Ikigai.Domain.Properties`.
- **IKI-44-R2** (Ubiquitous) Each property shall carry the requirement ids it verifies, in the same trait used by example tests (IKI-42-R1).
- **IKI-44-R3** (Ubiquitous) Generators shall exist for every value object and aggregate in IKI-34 and shall produce only values that the domain's own constructors accept.
- **IKI-44-R4** (Ubiquitous) Generators shall be biased toward boundaries: 0, 1 and maximum counts, 80 and 81 character text, 2, 3, 8, 9 and 16 players, empty hands, and tied scores.
- **IKI-44-R5** (Event-driven) When a property runs in a pull request, FsCheck shall generate at least 1,000 cases; in the nightly run, at least 20,000.
- **IKI-44-R6** (Event-driven) When a property fails, the pipeline shall print the shrunk counterexample and the seed, and the failure shall be reproducible locally from that seed.
- **IKI-44-R7** (Event-driven) When a property failure is fixed, the shrunk counterexample shall be added as a named example test through a thaw (IKI-42-R13), so it is checked on every run.

### Properties

- **IKI-44-R8** (Ubiquitous) The properties in the property table shall be implemented, each as one FsCheck property.
- **IKI-44-R9** (Ubiquitous) The Room aggregate shall be tested with a model-based property: FsCheck generates random sequences of commands from random callers, applies them to the real aggregate and to a simple reference model, and after every command checks the invariants of IKI-34 and that the two agree.
- **IKI-44-R10** (Ubiquitous) Every statement proved by Z3 in IKI-45 shall have a matching FsCheck property that checks the same statement against the real code, citing the proof id.
- **IKI-44-R11** (Optional feature) Where a rule is also implemented in TypeScript (IKI-34-R11), the same property shall be run against the TypeScript implementation with fast-check under Vitest.
- **IKI-44-R12** (Ubiquitous) Property test code shall be included in the freeze (IKI-42-R17), and the domain code it covers shall be included in mutation testing (IKI-43).

### Property table

| Id | Property, for all generated inputs | Verifies |
|---|---|---|
| P-1 | A circle set's region key is the same whatever order the circles were given in | IKI-8-R1 |
| P-2 | Every non-empty circle set maps to exactly one of the 15 regions, and distinct sets map to distinct regions | IKI-8-R1, IKI-8-R2 |
| P-3 | Cleaning card text twice gives the same result as cleaning it once, and the result is never longer than 80 characters nor has leading, trailing or doubled spaces | IKI-5-R7 |
| P-4 | Validating a saved solo game twice gives the same result as validating it once, and the result always satisfies every solo invariant | IKI-11-R6 |
| P-5 | A built deck has the mode's exact number of deck cards and prompts, no repeats, and at least one prompt per circle | IKI-3-R2, IKI-3-R3 |
| P-6 | After any sequence of keep, discard, skip and own-card actions, undoing all of them returns the game to its starting state | IKI-6-R2 |
| P-7 | For any player count 2 to 16 and any seat order, no author is allocated a slot about themselves | IKI-19-R1, IKI-40-R11 |
| P-8 | For any player count, every subject receives the number of slots in the variant table, and every author writes the number in the table | IKI-19-R1, IKI-40-R1 |
| P-9 | For 3 to 8 players, the circles of the slots a subject receives differ in count by at most 2 | IKI-19-R2 |
| P-10 | For 9 to 16 players, every subject's slots come from exactly 4 distinct authors | IKI-40-R12 |
| P-11 | Whatever cards a subject tries to place, the number chosen never exceeds the choice limit, and the limit is between 1 and the hand size for any non-empty hand | IKI-20-R4, IKI-40-R20 |
| P-12 | No sequence of votes leaves a voter with more than one vote per category per board, or with a vote for their own card | IKI-21-R3, IKI-21-R5 |
| P-13 | The sum of all players' scores equals the sum, over chosen and not removed cards, of circles placed plus twice the votes received | IKI-22-R1, IKI-22-R2, IKI-22-R4 |
| P-14 | Adding one vote to a card raises its author's score by exactly 2 and changes no one else's | IKI-22-R2 |
| P-15 | Removing a card never raises any score | IKI-22-R3 |
| P-16 | Scoring the same boards and votes in any order of cards and votes gives the same scoreboard | IKI-22-R8 |
| P-17 | Ranks are consistent: a higher total never has a worse rank, and equal totals have equal rank | IKI-22-R5 |
| P-18 | Under any command sequence, a room's phase never moves backwards within a match, and its version rises by exactly one per accepted command and not at all for a refused one | IKI-14-R1, IKI-16-R6 |
| P-19 | A refused command leaves the room exactly as it was | IKI-34-R7 |
| P-20 | For any room and any player, the snapshot built for that player contains no author id before Reveal, no other player's slot text and no other player's hand | IKI-25-R3, IKI-25-R4 |
| P-21 | Saving a room to its stored form and loading it back gives an equal room | IKI-32-R3 |
| P-22 | The TypeScript and C# region and text-cleaning functions give identical outputs for the same generated inputs | IKI-34-R11 |

### Sketch of a property

```csharp
[Property(MaxTest = 1000)]
[Trait("Requirement", "IKI-8-R1")]
public bool P1_region_key_ignores_order(NonEmptyArray<Circle> circles)
{
    var forward = CircleSet.Of(circles.Get);
    var reversed = CircleSet.Of(circles.Get.Reverse());
    return Region.From(forward).Key == Region.From(reversed).Key;
}
```

## Diagram

```mermaid
flowchart TD
  A([Property and generators]) --> B["FsCheck generates an input from a seed"]
  B --> C["Run the code under test"]
  C --> D{Property holds?}
  D -- yes --> E{Enough cases?}
  E -- no --> B
  E -- yes --> F([Pass])
  D -- no --> G["Shrink: try smaller inputs that still fail"]
  G --> H["Report smallest counterexample and seed"]
  H --> I["Fix code, or fix the rule in the spec"]
  I --> J["Add counterexample as a named example test (thaw, IKI-42)"]
  J --> A
```

```mermaid
sequenceDiagram
  participant F as FsCheck
  participant R as Real Room aggregate
  participant M as Reference model
  loop Each generated command sequence
    F->>R: Create room
    F->>M: Create model
    loop Each generated command
      F->>R: Apply command as a random caller
      F->>M: Apply the same command
      R-->>F: Result and events
      M-->>F: Expected result
      F->>F: Check results agree
      F->>F: Check every invariant of IKI-34
    end
  end
  Note over F: On failure, shrink to the shortest failing sequence
```

## Acceptance criteria

- Given the property project, then properties P-1 to P-22 exist, each tagged with its requirement ids (IKI-44-R2, IKI-44-R8).
- Given a deliberate fault that lets an eighth card be chosen from a hand of 12, then P-11 fails and the report shows a shrunk hand and the seed (IKI-44-R6).
- Given that seed, then the failure reproduces on a developer machine (IKI-44-R6).
- Given the model-based property, then a deliberate fault allowing `PlaceCard` during Voting is found and shrunk to a sequence of at most 6 commands (IKI-44-R9).
- Given generator statistics, then at least 5 percent of generated rooms have 2 players, 8 players, 9 players and 16 players respectively (IKI-44-R4).
- Given each proof in IKI-45, then a property citing its proof id exists (IKI-44-R10).
- Given the nightly run, then each property executes at least 20,000 cases (IKI-44-R5).

## Notes and open questions

- The reference model in IKI-44-R9 is a deliberately naive re-statement of the rules (plain lists and loops) written from the tickets, not from the aggregate's code.
- API details differ between FsCheck versions; the sketch shows intent and should follow the version pinned in the project.
- fast-check is the usual TypeScript counterpart to FsCheck. Open question: confirm it is acceptable, since only FsCheck was named.
