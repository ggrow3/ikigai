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
| Introductions, once IKI-57 is built: its starting value, the questions of each kind, the length of an answer | The introduction question lists (IKI-57) |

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
- **IKI-50-R12** (Ubiquitous) A published rule set document shall carry a stamp that names the base hash it passed under and a hash of its id, its version and its values.
- **IKI-50-R13** (Unwanted behaviour) If the values of a rule set document do not match the hash in its stamp, then the server shall refuse to load it and shall keep using the last rule set that passed.
- **IKI-50-R14** (Unwanted behaviour) If a room's settings are outside the ranges of the rule set a match starts under, then the server shall set them to that rule set's starting values.
- **IKI-50-R15** (Unwanted behaviour) If a stored room is in a match under a rule set the server does not have, then the server shall refuse to read the room.
- **IKI-50-R16** (Unwanted behaviour) If the stamp of the published standard rule set names a base hash other than the current base hash, then the pipeline shall fail the build and shall say that the rule set must be validated and published again.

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
- Given a published document, when one of its numbers is changed by hand, then the server refuses it and plays under the rule set it had (IKI-50-R12, IKI-50-R13).
- Given a lobby whose voting time is 60 seconds, when a version that allows at most 40 is published and the match starts, then the voting time is that version's starting value (IKI-50-R14).
- Given a stored match under a rule set the server no longer has, when the room is read, then it is refused and is not played under another rule set (IKI-50-R15).
- Given the published standard rule set, when a record in `requirements.yaml` changes and the rule set is not published again, then the check fails and says to run `verification\rules.ps1` (IKI-50-R16).
- Given a match played under every published rule set with every number of players it allows, then each match reaches the scores and its totals follow that rule set (IKI-50-R11).

## Notes and open questions

- This is the answer to "can the game rules be made dynamic and injected in code": yes for values and tables, checked by Z3 before use; no for behaviour, which stays in code and in the EARS requirements.
- Requirements that state a number, such as IKI-22-R1's 1 point per circle, become statements about the default rule set. Their records already read the number from `rules.yaml` where a table holds it.
- A rule set changes what the proofs in IKI-45 assume, so publishing one reruns every stage (IKI-46-R37).
- Published rule sets are shipped with the server. That question is settled for now; a host-editable rule set would open it again.
- Built with slice 8 on 2026-11-29. How it is laid out:
  - `rules/standard.yaml` is the rule source file, the one place the numbers are written. `verification\rules.ps1` makes two things from it: `verification/spec/rules.yaml` for the validator, and, only if the validator ends with `RESULT: PASSED` on approved records, the document `rules/published/standard.v1.json` (IKI-50-R4, IKI-50-R5). It also writes `web/src/domain/match/standardRules.ts`, the client's copy for where there is no server. `verification\rules.ps1 -Check` says whether all three still match the source; it runs no Z3.
  - Every document in `rules/published/` is built into the server's domain project as data. The domain reads its numbers through `IRuleSet` (IKI-50-R1, IKI-50-R2). `ValidatedRuleSetProvider` in the infrastructure layer checks each document's stamp before the server uses it, and also reads a folder named by the setting `RuleSets:Folder`, so that a document can be added without building the server again.
  - A room records `ruleSetId` and `ruleSetVersion` when a match starts and reads the match back under that rule set (IKI-50-R6, IKI-50-R7). A lobby has none recorded and uses the newest standard version the server has.
  - The snapshot carries `rules`: the id, version and name, and the values in the shape of the document (IKI-50-R8, IKI-16).
- What is in the rule set: the variant table with the votes for each variant, the points, the three timers with their ranges, the times of a large group (20 seconds a board up to 5 minutes for voting, 15 seconds a board at the reveal), the share of a hand with its range, the size below which a hand may be chosen whole, and whether authors are shown. What stays in code: the grace periods of IKI-24 and IKI-18, the 16 seats of a room, and the card text rules.
- Three shapes are fixed by the code and checked when a document is read: Duo is for exactly 2 players; in Duo and Standard everyone writes about everyone else and has one vote of each kind on a board; a row for a run of players is a Large group row.
- What Z3 checks is what `rules.yaml` holds: the variant and allocation tables, the starting timers and the choice limit. The points, the votes and the large-group times are not in a table the requirements are checked against, so for those the server checks only that they are numbers that can make a game. This is a gap in IKI-50-R4, and closing it needs new vocabulary and table rules.
- The server cannot work out the base hash, since Z3 and the translator are not deployed (IKI-47-R21). So for IKI-50-R5 it trusts the stamp, and checks that the stamp belongs to the values (IKI-50-R13). When an approved record changes, the base hash changes, and the standard rules must be published again with `verification\rules.ps1`.
- Since 2026-11-30 the build fails if that is forgotten (IKI-50-R16). `verification\rules.ps1 -Check` and a test of the rule set tool, which the pipeline runs, work out the current base hash and compare it with the stamp of the newest standard document. They need no Z3 and no translator: the base hash is the SHA-256 of `vocabulary.yaml`, `rules.yaml`, `requirements.yaml` and `exclusions.yaml` in `verification/spec/`, which the tool works out as the translator does. Three things follow. Any change to one of those files makes the stamp stale, also a change to a draft record or to a `status` line, because the base hash covers the whole file. The check says the stamp is stale; it does not say the rule set would fail, and only `rules.ps1` with Z3 settles that. And if the translator ever works out its base hash another way, this check fails on the next publish and must be changed with it. An older version, kept for stored matches, is not checked.
- A rule source in which six players have two rows was tried on 2026-11-29 and was not published. With two rows for exactly six players the translator stopped it, as two table rules with one id. With one row for 6 players and one for 6 to 7, Z3 found the contradiction in stage 1.
- Not built: the host's choice of rule set in the Lobby (IKI-50-R9), since there is one published rule set. The DeckBuilder of IKI-50-R2 is not given a rule set: the solo deck sizes are not among the dynamic values. A second rule set has not been published; the path for one (`rules.ps1 -Source`) was run only with rule sets that fail.
- The tests use a second rule set, "house", that exists only in the tests. Every one of its numbers differs from the standard rule set's, so a number left in the code fails a test. For IKI-50-R11 one test plays a whole match under each published rule set and under "house", with every number of players each allows. The property tests of IKI-44 are not built yet.
- In the client, demo mode and the printed sheets have no server, so they read `standardRules.ts`. A room on a server reads the `rules` of its snapshot. The scoring sentence and worked example on the printed rules sheet (IKI-38) are written for the standard rule set.
- Open question: should hosts be able to edit a rule set themselves? That would need the validator available at run time, which IKI-47-R21 currently forbids.
