# IKI-45: Formal verification of the rules with Z3

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | To Do |
| Priority | Medium |
| Story points | 8 |
| Labels | verification, formal-methods, smt |
| Component | Pipeline, Game server |
| Depends on | IKI-8, IKI-14, IKI-19, IKI-20, IKI-21, IKI-22, IKI-40, IKI-44 |

## Summary

Z3 is a solver for symbolic logic, from Microsoft Research. It is a satisfiability modulo theories (SMT) solver: given a logical formula over integers, reals, booleans, bit-vectors and similar theories, it decides whether any assignment of values makes the formula true. To prove a rule always holds, we ask Z3 to satisfy its negation. If Z3 answers `unsat`, no counterexample exists and the rule is proved for every case in range. If it answers `sat`, it returns a model: an exact counterexample. This ticket uses Z3 to check the rules and specifications of the game, and connects those results to the code.

## User story

As the designer of the game, I want the rules checked by a solver before anyone implements them, so that contradictions and missed cases are found on paper and not in play.

## Requirements (EARS)

### Tool and files

- **IKI-45-R1** (Ubiquitous) Proof obligations shall be written in SMT-LIB 2 format, one file per obligation, under `verification/smt/`, and checked with a pinned version of Z3.
- **IKI-45-R2** (Ubiquitous) Each file shall begin with comment lines stating its proof id, the requirement ids it verifies, the approved requirement ids it assumes, the claim in plain words, and the expected answer (`unsat` for a proof, `sat` for a deliberate search for a witness or counterexample).
- **IKI-45-R3** (Ubiquitous) A proof of validity shall be checked as the assumptions, supplied by the runner under IKI-45-R18, plus the negation of the claim, with `unsat` expected.
- **IKI-45-R4** (Ubiquitous) Each file shall enable model production, so that a `sat` answer comes with concrete values.
- **IKI-45-R5** (Ubiquitous) Z3 shall be used through its official .NET package, `Microsoft.Z3`, at a pinned version restored with the solution's other packages, from a runner project `EarsValidator`; the `z3` command-line executable of the same version shall be usable to run any `.smt2` file by hand.

### Running

- **IKI-45-R6** (Event-driven) When a pull request changes `specs/`, `verification/` or the rule constants, the pipeline shall run every proof obligation with a 60 second limit each.
- **IKI-45-R7** (Event-driven) When Z3's answer matches the expected answer, the runner shall record the obligation as proved or witnessed.
- **IKI-45-R8** (Unwanted behaviour) If Z3 answers `sat` where `unsat` was expected, then the runner shall fail, print the model as a counterexample in the game's own terms (player count, seats, cards, votes), and name the requirement ids.
- **IKI-45-R9** (Unwanted behaviour) If Z3 answers `unknown` or exceeds the time limit, then the runner shall fail; an unproved obligation is never treated as proved.
- **IKI-45-R10** (Event-driven) When a counterexample is found, it shall be resolved by changing the rule in its ticket or by correcting the formula, and in either case added as an example test (IKI-42-R13).

### Keeping proofs tied to specifications and code

- **IKI-45-R11** (Ubiquitous) Numbers used by both proofs and code — allocation table, score values, limits, circle geometry, setting ranges — shall live in one rule-constants file from which the SMT files are generated and which the C# and TypeScript code read, so that a proof is about the numbers the code uses.
- **IKI-45-R12** (Ubiquitous) Each proved statement shall have a matching FsCheck property that checks the same statement against the implemented code (IKI-44-R10).
- **IKI-45-R13** (Ubiquitous) Proof files shall be frozen with the tests (IKI-42-R17) and listed in the traceability report against their requirement ids (IKI-41-R2).
- **IKI-45-R14** (Ubiquitous) The documentation of each obligation shall state its bounds, for example "player counts 2 to 16", so that no proof is read as covering more than it does.

### What is verified

- **IKI-45-R15** (Ubiquitous) The obligations in the obligations table shall be implemented.
- **IKI-45-R16** (Ubiquitous) A consistency check shall assert all numeric constraints from the settings and variant tables together and expect `sat`, showing that the specification's constraints can all hold at once.

### Assumptions come from the approved requirements

- **IKI-45-R17** (Ubiquitous) Each obligation shall name the requirement ids it assumes in an `assumes:` header line, and its file shall contain only that header, any symbols local to the claim, and the claim itself.
- **IKI-45-R18** (Ubiquitous) The runner shall assemble each obligation's assumptions from the approved requirement records (IKI-47-R4, IKI-48-R14) and the rule constants, and shall add no assumption formula written by hand in the obligation file.
- **IKI-45-R19** (Unwanted behaviour) If an obligation file contains an assertion other than its claim, then the runner shall reject the file and name the line.
- **IKI-45-R20** (Unwanted behaviour) If an obligation assumes a requirement id whose record is missing, a draft, rejected or stale, then the runner shall not run the obligation and shall fail, naming the id.
- **IKI-45-R21** (Ubiquitous) An obligation that depends only on numbers, such as the circle geometry, shall declare `assumes: constants` and shall take those numbers from the rule constants file (IKI-45-R11).
- **IKI-45-R22** (Event-driven) When the runner is about to check an obligation, it shall first check that the obligation's assumptions on their own are satisfiable.
- **IKI-45-R23** (Unwanted behaviour) If an obligation's assumptions on their own are unsatisfiable, then the runner shall fail the obligation as vacuous, report the unsat core, and never record it as proved.
- **IKI-45-R24** (Event-driven) When an obligation is proved, the runner shall request the unsat core and record which assumed requirement ids the proof actually used.
- **IKI-45-R25** (Unwanted behaviour) If a proved obligation's unsat core does not include its negated claim, then the runner shall fail it as vacuous, because the assumptions alone were contradictory.
- **IKI-45-R26** (Event-driven) When a proof used fewer requirement ids than it declared, the runner shall list the unused ones as a warning, so that the header can be tightened.
- **IKI-45-R27** (Ubiquitous) No obligation shall be run, and no result shall be accepted, unless stages 1 to 4 of IKI-46-R31 have passed for the current base hash (IKI-46-R32, IKI-46-R36).
- **IKI-45-R28** (Event-driven) When an approved record that an obligation assumes is changed, the obligation's recorded result shall be marked invalid until it is rerun.

### Obligations

| Id | Claim | Verifies | Logic | Expected |
|---|---|---|---|---|
| F-1 | Each of the 15 non-empty circle sets has exactly one region; no two regions share a set | IKI-8-R1, IKI-8-R2 | bit-vectors of width 4 | unsat |
| F-2 | No point lies inside the love and paid circles while outside both good and needs; likewise for good and needs | IKI-8-R4, IKI-9-R1 | non-linear real arithmetic | unsat |
| F-3 | Each of the 13 drawable regions contains at least one point | IKI-9-R2 | non-linear real arithmetic | sat, 13 witnesses |
| F-4 | Each region's label position in the diagram lies inside that region | IKI-9-R2 | real arithmetic | unsat |
| F-5 | For 3 to 8 players, every subject receives between 12 and 15 cards and every author writes the same number | IKI-19-R1 | integer arithmetic | unsat |
| F-6 | For 3 to 8 players, the circle formula gives each subject circle counts that differ by at most 2 | IKI-19-R2 | integer arithmetic, bounded | unsat |
| F-7 | For 9 to 16 players, no author is assigned themselves, an author's 4 subjects are distinct, and each subject has exactly 4 authors | IKI-40-R11, IKI-40-R12 | integer arithmetic with modulo | unsat |
| F-8 | For any non-empty hand, the choice limit is at least 1 and at most the hand size | IKI-20-R4, IKI-40-R20 | integer arithmetic | unsat |
| F-9 | The phase transition relation never decreases the phase within a match | IKI-14-R1 | enumerated datatype | unsat |
| F-10 | From every phase before Scores there is an enabled transition once the deadline has passed, so a match cannot stall | IKI-14-R6, IKI-24-R3 | datatype, integers | unsat |
| F-11 | Total points awarded equal the sum over chosen cards of circles placed plus twice the votes; bounded to 4 players and 6 cards | IKI-22-R1, IKI-22-R2, IKI-22-R4 | integer arithmetic, bounded | unsat |
| F-12 | A card's score lies between 0 and 4 + 4 × (players − 1), since every player but its author may give it two votes | IKI-22-R1, IKI-22-R2 | integer arithmetic | unsat |
| F-13 | Search: can a voter in a Standard match have no card they are allowed to vote for? | IKI-21-R5, IKI-21-R6 | datatype, integers | sat, counterexample expected |
| F-14 | With IKI-21-R6 applied, every board's voting can complete: no voter is waited for who has no eligible card | IKI-21-R6, IKI-21-R8 | datatype, integers | unsat |
| F-15 | Gallery voting time for 9 to 16 players is between 3 and 5 minutes | IKI-40-R15 | integer arithmetic | unsat |
| F-16 | All setting ranges and variant table constraints are jointly satisfiable | IKI-14-R8, IKI-40-R1 | integer arithmetic | sat |

### How an obligation file is put together

The sketches below show the complete formula Z3 receives, so that they can be read on their own. In the repository, an obligation file holds only the header and the claim; the runner supplies the assumptions from the approved records. For F-5 the file is, in full:

```smt2
; id: F-5
; verifies: IKI-19-R1
; assumes: constants
; claim: for 3 to 8 players every subject receives between 12 and 15 cards
; expect: unsat
(assert (not (and (>= (* k (- n 1)) 12) (<= (* k (- n 1)) 15))))
```

and the runner places in front of it the declarations of `n` and `k` and the allocation table, generated from the rule constants. For an obligation about behaviour, such as F-14, the header reads `; assumes: IKI-21-R3, IKI-21-R5, IKI-21-R6, IKI-21-R8` and the runner inserts those four approved assertions.

### Sketch: proving F-5

```smt2
; id: F-5   verifies: IKI-19-R1   assumes: constants
; claim: for 3 to 8 players every subject receives between 12 and 15 cards
; expect: unsat
(set-logic QF_NIA)
(set-option :produce-models true)
(declare-const n Int)   ; players
(declare-const k Int)   ; slots per other player
(assert (and (>= n 3) (<= n 8)))
(assert (= k (ite (= n 3) 6 (ite (= n 4) 4 (ite (<= n 6) 3 2)))))
; negation of the claim
(assert (not (and (>= (* k (- n 1)) 12) (<= (* k (- n 1)) 15))))
(check-sat)
```

### Sketch: finding the counterexample F-13

```smt2
; id: F-13   verifies: IKI-21-R5, IKI-21-R6   assumes: IKI-19-R1, IKI-21-R5
; question: can a voter have no eligible card on a non-empty board?
; expect: sat  (the model is the case IKI-21-R6 exists to handle)
(set-logic QF_UFLIA)
(set-option :produce-models true)
(declare-const players Int)
(declare-const voter Int)
(declare-const subject Int)
(declare-fun author (Int) Int)      ; author of chosen card i
(declare-const cards Int)           ; chosen cards on the subject's board
(assert (and (>= players 3) (<= players 8)))
(assert (and (>= voter 0) (< voter players) (>= subject 0) (< subject players)))
(assert (and (>= cards 1) (<= cards 3)))
; authors are valid players and nobody writes about themselves
(assert (and (>= (author 0) 0) (< (author 0) players) (distinct (author 0) subject)))
(assert (=> (>= cards 2) (and (>= (author 1) 0) (< (author 1) players) (distinct (author 1) subject))))
(assert (=> (>= cards 3) (and (>= (author 2) 0) (< (author 2) players) (distinct (author 2) subject))))
; the voter wrote every chosen card
(assert (= (author 0) voter))
(assert (=> (>= cards 2) (= (author 1) voter)))
(assert (=> (>= cards 3) (= (author 2) voter)))
(check-sat)
(get-model)
```

Reading the answer: `sat` with, for example, `players = 3, subject = 0, voter = 1, cards = 1, author(0) = 1`. In the game's terms: in a 3-player match, if the only card a subject chose was written by one player, that player has nothing to vote for. This is why IKI-21-R6 exists; F-14 then proves the rule with R6 applied cannot stall.

### Command

```powershell
z3 -smt2 -T:60 verification/smt/F-05-allocation-standard.smt2
```

## Diagram

```mermaid
flowchart TD
  A["Rule in a ticket, as an EARS requirement"] --> B["State it as a formula: assumptions and claim"]
  B --> C["Assert assumptions and NOT claim"]
  C --> D["Z3 check-sat"]
  D --> E{Answer}
  E -- unsat --> F["No counterexample exists: claim holds<br/>for every case within the stated bounds"]
  E -- sat --> G["Model returned: an exact counterexample"]
  E -- "unknown or timeout" --> H["Fail: not proved. Simplify or bound the formula"]
  G --> I{Is the rule wrong or the formula wrong?}
  I -- rule --> J["Change the requirement in its ticket"]
  I -- formula --> K["Correct the formula"]
  J --> A
  K --> B
  G --> L["Add the counterexample as an example test"]
  F --> M["Matching FsCheck property checks the code obeys the proved statement (IKI-44)"]
  H --> B
```

```mermaid
flowchart LR
  subgraph Rules["Rules level"]
    S["Tickets: EARS requirements"]
    C["Rule constants file"]
    P["SMT-LIB obligations F-1 to F-16"]
    S --> P
    C --> P
    P --> V["Z3: proved, or counterexample"]
  end
  subgraph Code["Code level"]
    D["Domain code, C# and TypeScript"]
    Q["FsCheck properties P-1 to P-22"]
    X["Example tests"]
    M["Stryker mutation"]
    C --> D
    Q --> D
    X --> D
    M --> Q
    M --> X
  end
  V -- "each proved statement has a matching property" --> Q
  V -- "each counterexample becomes an example" --> X
```

## Acceptance criteria

- Given the 16 obligation files, when the runner executes them, then each answer matches its expected answer within 60 seconds (IKI-45-R6, IKI-45-R7, IKI-45-R15).
- Given the allocation table is edited so that 7 players get 1 slot per subject, when the SMT files are regenerated and run, then F-5 answers `sat` with `n = 7`, the runner fails, and the output reads in the game's terms and names IKI-19-R1 (IKI-45-R8, IKI-45-R11).
- Given F-13, then Z3 returns a model that corresponds to a board whose chosen cards all have one author (IKI-45-R4).
- Given a circle centre is moved in the constants so that an opposite pair gains an area, then F-2 answers `sat` with the coordinates of a point in that area (IKI-45-R8).
- Given an obligation that times out, then the runner reports failure and not success (IKI-45-R9).
- Given each obligation id, then a FsCheck property cites it and passes against the code (IKI-45-R12).
- Given the traceability report, then each obligation appears under its requirement ids with its bounds (IKI-45-R13, IKI-45-R14).

- Given an obligation file with a hand-written assumption added, then the runner rejects it and names the line (IKI-45-R19).
- Given an obligation that assumes a requirement whose record is still a draft, then it is not run and the id is named (IKI-45-R20).
- Given an approved record is edited so that an obligation's assumptions contradict each other, then the obligation fails as vacuous and is not recorded as proved (IKI-45-R22, IKI-45-R23, IKI-45-R25).
- Given a proved obligation, then its result lists the requirement ids its proof used, and any declared but unused ids as a warning (IKI-45-R24, IKI-45-R26).
- Given the consistency stage fails, then no obligation runs and none is shown as proved (IKI-45-R27).
- Given a record assumed by F-14 changes, then F-14's earlier result is invalid until rerun (IKI-45-R28).

## Notes and open questions

- Why assumptions are drawn from the approved records. A proof is only about the rules if its assumptions are the rules. If each proof file restated its assumptions by hand, a proof could pass against a slightly different rule from the one in the tickets, and nobody would see it. With one source, changing a requirement automatically changes every proof that relies on it.
- Why each proof checks its own assumptions first. From contradictory assumptions anything follows, so a proof would pass for the wrong reason. The global consistency gate (IKI-46-R32) catches this for the whole base; the per-proof check (IKI-45-R22) catches it for the subset a proof uses together with its local symbols.
- What this does and does not show. Z3 proves statements about a mathematical model of the rules. It does not read the C# or TypeScript. The code is tied to the model in three ways: shared constants (IKI-45-R11), a property per proved statement run against the real code (IKI-45-R12), and mutation testing showing those properties would notice a deviation (IKI-43). Together these give strong evidence, not a machine-checked proof of the compiled program.
- This ticket proves individual rules. Analysing the specification as a whole for conflicts, gaps and overlaps, and generating test cases from solver models, are specified in IKI-46.
- Some obligations are bounded (F-6, F-11). They are proofs for the stated sizes only; the matching properties sample beyond them.
- F-2 to F-4 use non-linear real arithmetic, where solvers can answer `unknown`. If they do, the fallback is to prove the same facts with exact rational sample points and interval reasoning, documented in the file.
- Z3 was chosen because it has an official .NET API, which lets the runner, the generator and the tests live in the same solution as the backend, and because it includes an optimiser that can ask for the smallest model (used in IKI-46). The obligation files are plain SMT-LIB 2 and would run on another SMT solver if that were ever needed.
- How EARS sentences are turned into the formulas used here is specified in IKI-47.
- The SMT sketches illustrate the method and must be run and confirmed when the files are created.
- Open question: should full program verification of the domain code (for example with a verifying language or a C# contracts tool) be considered later? Out of scope here.
