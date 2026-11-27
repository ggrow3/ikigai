# IKI-50: Dynamic rule sets injected into the game

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | domain, rules, configuration, verification |
| Component | Game server, Pipeline |
| Depends on | IKI-34, IKI-40, IKI-49 |

## Summary

The game's numbers — the variant for each player count, cards per subject, point values, timers and their limits, the choice limit — are held as data in a rule set and injected into the domain code, instead of being written into it. A rule set can then be changed, or a second one offered, without changing code. Every rule set must pass the Z3 validator (IKI-49) before the server will load it, so a rule set that contradicts itself or the requirements can never reach a match.

## User story

As the game's designer, I want to change the rules as data and have the change checked before it is used, so that I can tune the game or add a house-rules version without a code change and without breaking a rule by accident.

## What is dynamic and what is not

| Dynamic (in the rule set) | Fixed (in code and requirements) |
|---|---|
| Variant table: player counts, cards per subject, authors per subject | The phases and their order |
| Point values for circles and votes | Who may send which command, and the refusal order |
| Timer defaults and allowed ranges | Privacy and server authority (IKI-25) |
| Choice limit fraction and the small-hand exception | The four circles and the region model (IKI-8) |
| Votes per player in each variant | Card text rules |

## Requirements (EARS)

- **IKI-50-R1** (Ubiquitous) The values listed as dynamic in the table above shall be held in a rule set document and shall not appear as literals in domain code.
- **IKI-50-R2** (Ubiquitous) The domain shall read rule values only through a rule set interface, `IRuleSet`, supplied to the Room aggregate and to the SlotAllocator, ScoreCalculator and DeckBuilder services by dependency injection.
- **IKI-50-R3** (Ubiquitous) A rule set shall have an id and a version, and the same id and version shall always denote the same values.
- **IKI-50-R4** (Ubiquitous) The rule set document and the validator's `rules.yaml` shall be generated from one source file, so that the rules Z3 checks are the rules the server runs.
- **IKI-50-R5** (Unwanted behaviour) If a rule set has not passed every stage of the validator for the current base hash, then the server shall refuse to load it and shall keep using the last rule set that passed.
- **IKI-50-R6** (Event-driven) When a match starts, the server shall record the rule set id and version in the room, and shall use that rule set until the match ends.
- **IKI-50-R7** (Unwanted behaviour) If a new rule set version is published while a match is in progress, then that match shall continue under the version it started with.
- **IKI-50-R8** (Event-driven) When a client connects to a room, the server shall include the room's rule values in the snapshot (IKI-16-R5), so that the client shows limits and counts from the same rule set and holds no copy of its own.
- **IKI-50-R9** (Optional feature) Where more than one rule set has passed validation, the host shall be able to choose one in the Lobby, and the lobby shall name the rule set in use.
- **IKI-50-R10** (Ubiquitous) A rule set shall contain values and tables only, and shall not contain code or expressions that the server evaluates.
- **IKI-50-R11** (Ubiquitous) Property tests (IKI-44) and domain unit tests shall take the rule set as an input, and shall run against every rule set that is published.

## Diagram

```mermaid
classDiagram
  class IRuleSet {
    <<interface>>
    +Id string
    +Version int
    +VariantFor(players) Variant
    +Allocation(players) Allocation
    +PointsPerCircle int
    +PointsPerVote int
    +ChoiceLimit(hand, departures) int
    +TimerRange(phase) Range
  }
  class RuleSetDocument {
    +Id string
    +Version int
    +BaseHash string
  }
  class ValidatedRuleSetProvider {
    +Current() IRuleSet
    +Get(id, version) IRuleSet
  }
  class Room
  class SlotAllocator
  class ScoreCalculator
  IRuleSet <|.. RuleSetDocument
  ValidatedRuleSetProvider --> RuleSetDocument : loads only if validated
  Room --> IRuleSet : pinned at match start
  SlotAllocator --> IRuleSet
  ScoreCalculator --> IRuleSet
```

```mermaid
flowchart LR
  SRC["Rule source file"] --> GEN["Generate"]
  GEN --> RY["rules.yaml for the validator"]
  GEN --> RD["Rule set document for the server"]
  RY --> VAL{"Z3 validator passes?"}
  VAL -- "no" --> STOP["Not published, report names the conflict"]
  VAL -- "yes" --> PUB["Published with the base hash"]
  RD --> PUB
  PUB --> SRV["Server loads it and injects IRuleSet"]
```

## Acceptance criteria

- Given the domain projects, when they are searched for the point values and table numbers, then none appears as a literal (IKI-50-R1).
- Given a rule set in which six players are given two different card counts, when it is published, then the validator fails, it is not published, and the server keeps the previous rule set (IKI-50-R5).
- Given a match in progress under version 3, when version 4 is published, then that match finishes under version 3 and the next match starts under version 4 (IKI-50-R6, IKI-50-R7).
- Given a rule set that awards 2 points per circle, when a match is scored, then the totals use 2 and the client shows 2 without a client release (IKI-50-R2, IKI-50-R8).
- Given two validated rule sets, when the host opens the Lobby, then both can be chosen and the lobby names the one in use (IKI-50-R9).
- Given a rule set document containing an expression in place of a number, when it is loaded, then it is rejected (IKI-50-R10).

## Notes and open questions

- This is the answer to "can the game rules be made dynamic and injected in code": yes for values and tables, checked by Z3 before use; no for behaviour, which stays in code and in the EARS requirements.
- Requirements that state a number, such as IKI-22-R1's 1 point per circle, become statements about the default rule set. Their records already read the number from `rules.yaml` where a table holds it.
- A rule set changes what the proofs in IKI-45 assume, so publishing one reruns every stage (IKI-46-R37).
- Open question: store published rule sets in the `rooms` database (IKI-32) or ship them with the server? Shipping is simpler and is assumed until a host-editable rule set is wanted.
- Open question: should hosts be able to edit a rule set themselves? That would need the validator available at run time, which IKI-47-R21 currently forbids.
