# IKI-46: Specification analysis and test generation with Z3

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | To Do |
| Priority | High |
| Story points | 8 |
| Labels | verification, formal-methods, smt, test-generation |
| Component | Pipeline, Game server, Web client (Vue) |
| Depends on | IKI-16, IKI-34, IKI-42, IKI-44, IKI-45 |

## Summary

Z3 is a solver for satisfiability modulo theories (SMT). IKI-45 uses it to prove individual rules. This ticket uses it in two further ways: **specification analysis** — checking the requirements themselves for contradictions, gaps, overlaps and dead rules before any code exists — and **test generation** — asking the solver for concrete inputs that exercise every case of every rule, and turning those into tests.

## User story

As the designer of the game, I want the solver to tell me where my rules contradict each other or leave a case undecided, and to hand me the test cases that cover every rule, so that the specification is sound and the tests are complete by construction and not by imagination.

## Requirements (EARS)

### Formalising the specification

- **IKI-46-R1** (Ubiquitous) Each rule requirement in the formal scope table shall be written as one named SMT-LIB assertion whose name is its requirement id, in `verification/spec/`.
- **IKI-46-R2** (Ubiquitous) EARS requirements shall be translated to formulas by the pattern table, so that the same wording always yields the same shape of formula.
- **IKI-46-R3** (Ubiquitous) Each command of the hub contract (IKI-16) shall have a decision table in the formal model giving, for every combination of phase, caller role and input condition, exactly one outcome: accepted, or one named error code.
- **IKI-46-R4** (Optional feature) Where several refusal conditions hold at once, the decision table shall fix the order in which they are checked, and that order shall be stated in IKI-16.

### Specification analysis

- **IKI-46-R5** (Event-driven) When the specification files change, the pipeline shall check **consistency**: all named requirement assertions together shall be satisfiable.
- **IKI-46-R6** (Unwanted behaviour) If the requirements are jointly unsatisfiable, then the runner shall request an unsatisfiable core from Z3 and report the requirement ids in it as the conflicting set.
- **IKI-46-R7** (Event-driven) When the specification files change, the pipeline shall check **vacuity**: for each requirement with a trigger, state or condition, that trigger shall be satisfiable together with all other requirements.
- **IKI-46-R8** (Unwanted behaviour) If a requirement's trigger can never be satisfied, then the runner shall report the requirement as dead and fail.
- **IKI-46-R9** (Event-driven) When the specification files change, the pipeline shall check **completeness**: for each decision table, no input shall exist that matches no row.
- **IKI-46-R10** (Unwanted behaviour) If an input matches no row, then the runner shall print that input in the game's terms as a gap and fail.
- **IKI-46-R11** (Event-driven) When the specification files change, the pipeline shall check **determinism**: no input shall match two rows with different outcomes.
- **IKI-46-R12** (Unwanted behaviour) If an input matches two rows with different outcomes, then the runner shall print the input and both rows as an overlap and fail.
- **IKI-46-R13** (Event-driven) When the specification files change, the pipeline shall check **redundancy**: for each requirement, whether it is implied by the others, and shall list any such requirement as a warning without failing.
- **IKI-46-R14** (Event-driven) When the specification files change, the pipeline shall check **reachability**: every phase, every error code and every variant shall have at least one satisfying scenario.
- **IKI-46-R15** (Ubiquitous) The analysis report shall be published with each pipeline run and shall list every finding against requirement ids.

### Test generation

- **IKI-46-R16** (Event-driven) When the specification files change, the generator shall ask Z3 for one satisfying model for each row of each decision table, and write each model as a test case with its input and its expected outcome.
- **IKI-46-R17** (Ubiquitous) For every numeric limit in the rules, the generator shall produce boundary cases at the limit, one below and one above, by asserting each of those values and asking for a model.
- **IKI-46-R18** (Ubiquitous) For each decision table the generator shall produce cases in which each single condition alone changes the outcome, so that every condition is shown to matter independently.
- **IKI-46-R19** (Optional feature) Where more variety is wanted for a row, the generator shall enumerate further models by asserting that the next model differs from those already found, up to a configured count.
- **IKI-46-R20** (Ubiquitous) For multi-step behaviour the generator shall unroll the phase machine to a bounded number of steps and ask for command sequences that reach each phase, each error code and each variant, and write each as a scenario test.
- **IKI-46-R21** (Ubiquitous) Generated cases shall be written to language-neutral JSON files under `verification/generated/`, each case carrying the requirement ids it covers and the row or boundary that produced it.
- **IKI-46-R22** (Ubiquitous) The C# test project and the TypeScript test project shall each run every generated case through a single data-driven test, comparing the implementation's outcome with the expected outcome from the formal model.
- **IKI-46-R23** (Ubiquitous) Generation shall be reproducible: with the same specification files, constants and pinned Z3 version, the generator shall produce identical files.
- **IKI-46-R24** (Event-driven) When the pipeline runs, it shall regenerate the cases and fail if they differ from the committed files.
- **IKI-46-R25** (Ubiquitous) Generated case files shall be frozen with the other tests (IKI-42-R17) and may change only in a test-only or specification change.
- **IKI-46-R26** (Event-driven) When any proof in IKI-45 or analysis in this ticket yields a counterexample, the generator shall add it to the generated cases with the outcome the corrected rule requires.
- **IKI-46-R27** (Ubiquitous) The pipeline shall report coverage of the specification by generated cases: rows covered, boundaries covered, error codes reached and phase transitions exercised, each as a count out of the total.
- **IKI-46-R28** (Unwanted behaviour) If any decision-table row, boundary or error code has no generated case, then the pipeline shall fail and name it.

### Checking the generated tests

- **IKI-46-R29** (Ubiquitous) Code covered by generated cases shall be mutation tested (IKI-43), and the mutation score achieved by generated cases alone shall be reported separately from hand-written tests.
- **IKI-46-R30** (Unwanted behaviour) If a generated case fails against the implementation, then the failure shall be triaged as an implementation fault or a formal-model fault, and the formal model shall be corrected only through a specification change to the ticket it formalises.

### Order of checks and hard gates

- **IKI-46-R31** (Ubiquitous) The runner shall execute its stages in this fixed order: 1 consistency, 2 dead rules, 3 completeness and determinism of decision tables, 4 reachability, 5 proofs (IKI-45), 6 test generation.
- **IKI-46-R32** (Unwanted behaviour) If the consistency stage fails, then the runner shall run no later stage, shall report every proof and every generated case as "not run: specification inconsistent", and shall exit with an error.
- **IKI-46-R33** (Unwanted behaviour) If the consistency stage fails, then every proof result and generated case recorded for the previous version of the approved records shall be marked invalid, and no requirement shall be shown as proved or verified until the stages pass again.
- **IKI-46-R34** (Unwanted behaviour) If stage 2, 3 or 4 fails, then the runner shall not run proofs or test generation, and shall name the requirement ids and decision tables at fault.
- **IKI-46-R35** (Ubiquitous) The base for every stage shall be the same set: the vocabulary, the rule constants and the approved requirement records (IKI-48-R14), identified by one hash computed over them.
- **IKI-46-R36** (Ubiquitous) Every analysis result, proof result and generated case file shall record the base hash it was computed against, and shall be accepted only while that hash equals the current base hash.
- **IKI-46-R37** (Event-driven) When the base hash changes, the pipeline shall rerun all six stages from the first, and shall not reuse any earlier result.
- **IKI-46-R38** (Unwanted behaviour) If the `prove` or `generate` command is run on its own, then the runner shall first run stages 1 to 4 against the current base and shall refuse to continue if any of them fails.
- **IKI-46-R39** (Ubiquitous) The consistency stage shall expect `sat` and shall keep the model Z3 returns as a recorded example scenario, as evidence that the base describes at least one possible game state.

### EARS to formula

| EARS pattern | Wording | Formula shape |
|---|---|---|
| Ubiquitous | The system shall R | for every state s: R(s) |
| Event-driven | When T, the system shall R | for every state s and next state s′: T(s) implies R(s, s′) |
| State-driven | While S, the system shall R | for every state s: S(s) implies R(s) |
| Optional feature | Where F, the system shall R | for every state s: F(s) implies R(s) |
| Unwanted behaviour | If C, then the system shall R | for every state s and next state s′: C(s) implies R(s, s′) |

### Formal scope

| Area | Requirements formalised |
|---|---|
| Regions | IKI-8-R1 to IKI-8-R4 |
| Card text | IKI-5-R7 |
| Match phases and settings | IKI-14-R1, IKI-14-R5, IKI-14-R6, IKI-14-R8 |
| Joining and lobby | IKI-17-R4 to IKI-17-R6, IKI-18-R4, IKI-18-R5 |
| Writing | IKI-19-R1, IKI-19-R2, IKI-19-R9 |
| Building | IKI-20-R3 to IKI-20-R5, IKI-20-R9 |
| Voting | IKI-21-R3 to IKI-21-R6, IKI-21-R9 |
| Scoring | IKI-22-R1 to IKI-22-R5 |
| Player counts | IKI-40-R1, IKI-40-R3, IKI-40-R6, IKI-40-R11, IKI-40-R19 to IKI-40-R22 |
| Authority | IKI-25-R1 to IKI-25-R4 |

Requirements about layout, wording, performance and infrastructure are outside the formal scope and are verified by the other test levels in IKI-28.

### Example decision table: `PlaceCard`

Conditions are checked top to bottom; the first that holds decides the outcome (IKI-46-R4).

| Row | Phase is Building | Caller's board not submitted | Card is about caller | Circles valid | Clearing, or already chosen, or under limit | Outcome |
|---|---|---|---|---|---|---|
| 1 | no | any | any | any | any | `WrongPhase` |
| 2 | yes | no | any | any | any | `WrongPhase` |
| 3 | yes | yes | no | any | any | `NotYourCard` |
| 4 | yes | yes | yes | no | any | `CircleInvalid` |
| 5 | yes | yes | yes | yes | no | `ChoiceLimitReached` |
| 6 | yes | yes | yes | yes | yes | accepted |

Generated from this table: 6 row cases; boundary cases with chosen equal to limit − 1, limit and limit + 1; and for each of the five conditions a pair of cases differing only in that condition.

### Sketch: finding a conflict with an unsatisfiable core

```smt2
; analysis: consistency of start conditions
; expect: sat. If unsat, the core names the conflicting requirements.
(set-logic QF_LIA)
(set-option :produce-unsat-cores true)
(declare-const connected Int)
(declare-const canStart Bool)
(assert (! (=> canStart (>= connected 2))  :named IKI-18-R4))
(assert (! (=> canStart (<= connected 16)) :named IKI-40-R3))
(assert (! (=> canStart (>= connected 3))  :named OLD-IKI-13-R1))
(assert (! (and canStart (= connected 2))  :named IKI-40-R6-duo-can-start))
(check-sat)
(get-unsat-core)
```

Reading the answer: `unsat` with core `(OLD-IKI-13-R1 IKI-40-R6-duo-can-start)`. In the game's terms: a rule saying a match needs 3 players contradicts the Duo variant. This is the conflict that was resolved by hand when IKI-40 was written; with this analysis in place the solver finds such conflicts automatically.

### Sketch: generating a boundary test

```smt2
; generation: PlaceCard, row 5, boundary chosen = limit
(set-logic QF_LIA)
(set-option :produce-models true)
(declare-const hand Int)
(declare-const chosen Int)
(declare-const limit Int)
(assert (and (>= hand 1) (<= hand 15)))
(assert (= limit (div (+ hand 1) 2)))
(assert (and (>= chosen 0) (<= chosen limit)))
(assert (= chosen limit))          ; the boundary
(check-sat)
(get-model)
```

A model such as `hand = 12, limit = 6, chosen = 6` becomes:

```json
{
  "id": "PlaceCard-row5-boundary-at-limit",
  "requirements": ["IKI-20-R4", "IKI-20-R5"],
  "given": { "phase": "Building", "handSize": 12, "alreadyChosen": 6, "cardIsAboutCaller": true, "circles": ["love"] },
  "when": "PlaceCard",
  "then": { "ok": false, "errorCode": "ChoiceLimitReached" }
}
```

## Diagram

The gates, in order:

```mermaid
flowchart TD
  B(["Base: vocabulary, rule constants, approved records<br/>one hash"]) --> S1{"Stage 1: consistent?"}
  S1 -- no --> X1["STOP. Unsat core names the conflict.<br/>All proofs and cases: not run.<br/>Earlier results marked invalid."]
  S1 -- yes --> S2{"Stage 2: every rule can fire?"}
  S2 -- no --> X2["STOP. Dead requirement named."]
  S2 -- yes --> S3{"Stage 3: tables complete and deterministic?"}
  S3 -- no --> X3["STOP. Gap or overlap scenario shown."]
  S3 -- yes --> S4{"Stage 4: every phase, error and variant reachable?"}
  S4 -- no --> X4["STOP. Unreachable item named."]
  S4 -- yes --> S5["Stage 5: proofs, each assuming approved records (IKI-45)"]
  S5 --> S6["Stage 6: test generation"]
  S6 --> R(["Results stamped with the base hash"])
  X1 --> F["Fix the tickets or records"]
  X2 --> F
  X3 --> F
  X4 --> F
  F --> B
```

Specification analysis:

```mermaid
flowchart TD
  A["EARS requirements in tickets"] --> B["Named SMT assertions, one per requirement id"]
  B --> C{"Consistency: all satisfiable together?"}
  C -- no --> C1["Unsat core: the conflicting requirement ids"]
  C -- yes --> D{"Vacuity: can each trigger occur?"}
  D -- no --> D1["Dead requirement"]
  D -- yes --> E{"Completeness: does every input match a row?"}
  E -- no --> E1["Gap: an input with no rule, shown as a scenario"]
  E -- yes --> F{"Determinism: one outcome per input?"}
  F -- no --> F1["Overlap: one input, two outcomes"]
  F -- yes --> G{"Reachability: every phase, error and variant?"}
  G -- no --> G1["Unreachable phase or error code"]
  G -- yes --> H["Redundancy scan: warnings only"]
  H --> I(["Specification accepted, report published"])
  C1 --> Fix["Change the tickets"]
  D1 --> Fix
  E1 --> Fix
  F1 --> Fix
  G1 --> Fix
  Fix --> A
```

Test generation:

```mermaid
flowchart TD
  S["Accepted formal specification"] --> R["For each decision-table row:<br/>assert the row's conditions, get a model"]
  S --> Bd["For each limit:<br/>assert value at, below and above, get models"]
  S --> Ind["For each condition:<br/>get a pair differing only in that condition"]
  S --> Seq["Unroll phase machine k steps:<br/>get command sequences reaching each target"]
  CE["Counterexamples from IKI-45 and analysis"] --> W
  R --> W["Write cases as JSON with requirement ids and expected outcome"]
  Bd --> W
  Ind --> W
  Seq --> W
  W --> Cov{"Every row, boundary and error code covered?"}
  Cov -- no --> Fail["Fail, name what is uncovered"]
  Cov -- yes --> Frz["Freeze generated cases (IKI-42)"]
  Frz --> CS[".NET data-driven test"]
  Frz --> TS["TypeScript data-driven test"]
  CS --> Imp{Implementation agrees with model?}
  TS --> Imp
  Imp -- yes --> Mut["Stryker: do generated cases kill mutants? (IKI-43)"]
  Imp -- no --> Tri["Triage: implementation fault or model fault"]
```

How the three uses of Z3 fit together:

```mermaid
sequenceDiagram
  participant T as Tickets
  participant Z as Z3
  participant G as Generated cases
  participant C as Code and tests
  T->>Z: Requirements as named assertions
  Z-->>T: Analysis: conflicts, gaps, overlaps, dead rules
  Note over T: Tickets corrected until the analysis is clean
  T->>Z: Rule claims, negated (IKI-45)
  Z-->>T: Proved, or exact counterexample
  T->>Z: Each row, boundary and target scenario
  Z-->>G: One concrete model per case
  G->>C: Run every case against the .NET and TypeScript code
  C-->>G: Agreement, or a failing case to triage
  Note over C: FsCheck samples beyond the generated cases, Stryker checks the tests
```

## Acceptance criteria

- Given the formal scope table, then every listed requirement exists as a named assertion with its id (IKI-46-R1).
- Given a contradictory rule is added in a trial branch (a match needs 3 players, alongside the Duo variant), then the pipeline fails and the report names the two conflicting requirement ids from the unsat core (IKI-46-R5, IKI-46-R6).
- Given a requirement whose condition is "while a room has 17 players", then it is reported as dead, because IKI-40-R3 makes that impossible (IKI-46-R7, IKI-46-R8).
- Given row 2 is deleted from the `PlaceCard` table, then the completeness check prints a gap scenario: Building, board already submitted (IKI-46-R9, IKI-46-R10).
- Given two rows of a table are edited to overlap with different outcomes, then the determinism check prints the shared input and both outcomes (IKI-46-R11, IKI-46-R12).
- Given every command in IKI-16, then a decision table exists and each error code in IKI-16 is reached by at least one generated case (IKI-46-R3, IKI-46-R14, IKI-46-R28).
- Given the `PlaceCard` table, then generated cases include one per row, three per numeric limit and a pair per condition (IKI-46-R16, IKI-46-R17, IKI-46-R18).
- Given the generator is run twice, then the output files are byte-identical; given a committed case file is edited by hand, then the pipeline fails on the difference (IKI-46-R23, IKI-46-R24).
- Given the generated cases, then the same JSON files are executed by the C# and the TypeScript test projects (IKI-46-R22).
- Given a deliberate fault in the implementation's check order (limit checked before card ownership), then a generated case fails and names IKI-46-R4's order (IKI-46-R22).
- Given the coverage report, then rows, boundaries, error codes and transitions each show covered out of total, all at 100 percent (IKI-46-R27).
- Given the mutation report, then the score from generated cases alone is shown beside the overall score (IKI-46-R29).

- Given a contradiction is introduced into the approved records, when the pipeline runs, then it stops at stage 1, reports every proof and generated case as "not run: specification inconsistent", and the status report shows no requirement as proved (IKI-46-R32, IKI-46-R33).
- Given the same contradiction, when `prove` is run directly, then it runs stages 1 to 4 first and refuses to run any proof (IKI-46-R38).
- Given proof results recorded against an earlier base hash, when one approved record changes, then those results are not accepted and all six stages rerun (IKI-46-R36, IKI-46-R37).
- Given a gap in one decision table, then no proofs and no generation run, and the table is named (IKI-46-R34).
- Given a passing run, then every result file carries the same base hash, and the consistency stage has stored an example scenario (IKI-46-R35, IKI-46-R39).

## Notes and open questions

- Why consistency is a hard gate. A proof succeeds when Z3 finds no counterexample. If the requirements contradict each other, nothing satisfies them, so no counterexample can exist to anything and every proof would pass. A contradictory base therefore makes all proofs worthless and makes test generation impossible; it must stop everything.
- Division of labour. Analysis asks "is the specification itself sound and complete?" Proofs (IKI-45) ask "does this particular rule always hold?" Generation asks "what concrete cases must the code handle?" FsCheck (IKI-44) then samples far beyond those cases, and Stryker (IKI-43) checks the tests would notice a fault.
- The expected outcome of a generated case comes from the formal model, not from the implementation, so the case is an independent check of the code. If the model and the tickets ever disagree, the tickets win and the model is corrected (IKI-46-R30).
- The solver chooses any satisfying model, so generated values can look arbitrary. Each case therefore records which row or boundary it represents, and the generator uses Z3's optimiser (`minimize` objectives on counts such as players, hand size and cards) so that each case is the smallest one that satisfies its row.
- Reproducibility across Z3 versions is not guaranteed, which is why the version is pinned (IKI-45-R1) and the cases are committed and compared (IKI-46-R24).
- Formalising a requirement can itself be done wrongly. Review of each assertion against its EARS sentence is part of the specification change that introduces it.
- The rules by which each EARS sentence becomes a named assertion (IKI-46-R1, IKI-46-R2) are specified in full in IKI-47.
- The SMT sketches illustrate the method and must be run and confirmed when the files are created.
- Open question: extend the formal scope to the solo game's state machine (IKI-4 to IKI-7)? It is small and would be a low-cost addition.
