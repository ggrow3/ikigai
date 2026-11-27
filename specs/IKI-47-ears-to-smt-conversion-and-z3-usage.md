# IKI-47: How Z3 is used, and how EARS requirements are converted to SMT

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | To Do |
| Priority | High |
| Story points | 8 |
| Labels | verification, formal-methods, smt, z3, ears |
| Component | Pipeline, Game server |
| Depends on | IKI-34, IKI-42, IKI-45, IKI-46 |

## Summary

Z3 is a solver for symbolic logic. It does not run the game; it reasons about formulas that describe the game's rules. This ticket explains, end to end, how Z3 is used in this project and specifies the method by which an EARS sentence in a ticket becomes an SMT formula Z3 can check. IKI-45 (proofs) and IKI-46 (analysis and test generation) both depend on this conversion.

## User story

As someone reading or writing these tickets, I want to see exactly how an English requirement turns into something a solver can check, so that I can trust the results and write requirements that convert cleanly.

## How Z3 is going to be used

Z3 is given a set of logical statements over symbols such as `phase`, `chosen` and `limit`, and answers one question: **is there any assignment of values that makes all of them true?** It answers `sat` with an example assignment (a *model*), `unsat` (none exists, optionally with the subset of statements responsible, an *unsat core*), or `unknown`.

Every use in this project is a way of phrasing a question in that form:

| Use | Question in plain words | What is given to Z3 | Z3 answer wanted | What we do with it | Ticket |
|---|---|---|---|---|---|
| Consistency | Do the requirements contradict each other? | All requirement formulas | `sat` | If `unsat`, the unsat core names the conflicting requirement ids | IKI-46 |
| Dead rule | Can this requirement's trigger ever happen? | All requirements plus the trigger | `sat` | If `unsat`, the requirement can never apply | IKI-46 |
| Gap | Is there an input no rule decides? | All rows' conditions, negated | `unsat` | If `sat`, the model is the undecided input | IKI-46 |
| Overlap | Can one input get two different outcomes? | Two rows' conditions together | `unsat` | If `sat`, the model is the ambiguous input | IKI-46 |
| Proof | Does this rule always hold? | Requirements plus the rule negated | `unsat` | If `sat`, the model is an exact counterexample | IKI-45 |
| Test generation | Give me a concrete case for this row or boundary | Requirements plus that row's condition | `sat` | The model becomes a test case | IKI-46 |
| Smallest case | Give me the smallest such case | As above, with a `minimize` objective | `sat` | A readable minimal test case | IKI-46 |
| What-if | If I change this number, what breaks? | Requirements with the changed constant | either | Run before changing a ticket | this ticket |

Where and when it runs:

- Z3 is used through its official .NET package, `Microsoft.Z3`, from a console project, `EarsValidator`. It is in the solution `ears/EarsTranslator.slnx`, beside the EARS translator, `EarsTranslator`. Both are separate from the game (IKI-49). The validator runs the translator as a separate process. It runs on developer machines and in the pipeline. **It is never part of the deployed game** and players' requests never reach it.
- It runs when `specs/`, `verification/` or the rule constants change (IKI-45-R6), and nightly.
- The questions are asked in a fixed order, and consistency is a hard gate: if the approved requirements contradict each other, nothing after it runs and no proof or generated test is accepted (IKI-46-R31, IKI-46-R32). Every proof takes its assumptions from the approved requirement records, never from formulas written by hand (IKI-45-R18).
- One command per use, for example:

```powershell
verification/validate.ps1
```

```powershell
dotnet run --project ears/src/EarsValidator -- prove
```

```powershell
dotnet run --project ears/src/EarsValidator -- generate
```

```powershell
dotnet run --project ears/src/EarsValidator -- whatif --set choiceFraction=0.25
```

## How EARS is converted to SMT

The conversion has five steps. Step 1 is done by a person. Step 2 is drafted by a language model and approved by a person (IKI-48), or written by hand. Steps 3 to 5 are done by the converter tool.

**Step 1 — Vocabulary.** Every noun and measurable thing the formal requirements mention is declared once as a typed symbol, taken from the ubiquitous language in IKI-34.

**Step 2 — Structure the sentence.** The EARS sentence is split into its parts — pattern, trigger or condition, and response — and each part is written as a short expression over the vocabulary. A language model proposes these expressions and a person approves them (IKI-48).

**Step 3 — Apply the pattern's template.** Each EARS pattern has one fixed formula shape. The parts are substituted into it.

**Step 4 — Name and emit.** The formula is emitted as an SMT-LIB assertion named with the requirement id.

**Step 5 — Check the translation.** The tool prints the formula back as an English sentence and asks Z3 for one scenario that satisfies it and one that violates it, for the reviewer to confirm.

### Step 1: vocabulary

| Thing in the tickets | Symbol | SMT type | Before / after |
|---|---|---|---|
| Phase of the match | `phase`, `phase_next` | datatype `Phase` | both |
| Number of connected players | `connected` | `Int` | before |
| Cards in the caller's hand | `hand` | `Int` | before |
| Cards the caller has chosen | `chosen`, `chosen_next` | `Int` | both |
| Choice limit | `limit` | `Int` | derived |
| The command sent | `command` | datatype `Command` | input |
| Result returned | `outcome` | datatype `Outcome` | output |
| Card is about the caller | `aboutCaller` | `Bool` | input |
| Room version | `version`, `version_next` | `Int` | both |
| Time in seconds | `now`, `now_next`, `deadline` | `Int` | both |

A requirement about change needs two moments. Every state symbol therefore has a *before* form and an *after* form with the suffix `_next`. "The server shall store the card" is a statement about `_next` symbols; "leaves the state unchanged" is the statement that each `_next` equals its before value.

### Step 2: structured form

Each formalised requirement has a record in `verification/spec/requirements.yaml`, next to its unchanged English text. The `when` and `condition` parts may use inputs only; a result such as `outcome`, or any `_next` symbol, belongs in the `response` (IKI-49-R8):

```yaml
- id: IKI-20-R5
  pattern: unwanted
  text: >
    If a player tries to choose a card beyond the limit, then the server shall
    refuse with ChoiceLimitReached and the client shall say how many choices are in use.
  when:
    command: PlaceCard
  condition: phase == Building and aboutCaller and circlesValid and addsChoice and chosen >= limit
  response: outcome == ChoiceLimitReached and chosen_next == chosen
  not_formalised: "the client shall say how many choices are in use (user interface wording)"
```

### Step 3: one template per EARS pattern

`s` stands for the before symbols, `s′` for the after symbols, `in` for the command and its inputs.

| EARS pattern | Sentence shape | Parts | Formula |
|---|---|---|---|
| Ubiquitous | The system shall R | R | `R(s)` and `R(s′)` — true in every state |
| State-driven | While S, the system shall R | S, R | `S(s) ⇒ R(s)` |
| Event-driven | When T, the system shall R | T, R | `T(s, in) ⇒ R(s, in, s′)` |
| Optional feature | Where F, the system shall R | F, R | `F(config) ⇒ R(s)` |
| Unwanted behaviour | If C, then the system shall R | C, R | `C(s, in) ⇒ R(s, in, s′)`, where R normally includes "state unchanged" |
| Complex | While S, when T, the system shall R | S, T, R | `(S(s) ∧ T(s, in)) ⇒ R(s, in, s′)` |

How common English phrases map:

| Phrase in a requirement | SMT |
|---|---|
| "shall" | the consequent of the implication |
| "shall not" | `(not …)` in the consequent |
| "at most 80", "at least 1", "between 3 and 10" | `(<= x 80)`, `(>= x 1)`, `(and (>= x 3) (<= x 10))` |
| "half the hand, rounded up" | `(= limit (div (+ hand 1) 2))` |
| "exactly one" | sum of indicator terms equals 1, or a datatype with one value |
| "each player", "every card" | expanded over the finite range in the rule constants (up to 16 players); a quantifier only where expansion is impractical |
| "unique within the room" | `(distinct …)` |
| "refuse with X" | `(= outcome X)` and each `_next` symbol equals its before value |
| "leave the state unchanged" | each `_next` symbol equals its before value |
| "never moves backwards" | `(>= (ord phase_next) (ord phase))` |
| "within 2 seconds" | `(<= (- now_next now) 2)` |
| "after the deadline" | `(>= now deadline)` |
| "the first that applies" | each row's condition includes the negation of the rows above it |

### Step 4: worked examples, one per pattern

Shared declarations:

```smt2
(declare-datatypes ((Phase 0)) (((Lobby) (Writing) (Building) (Voting) (Reveal) (Scores))))
(declare-datatypes ((Outcome 0)) (((Accepted) (WrongPhase) (NotYourCard) (CircleInvalid) (ChoiceLimitReached))))
(declare-const phase Phase)
(declare-const connected Int)
(declare-const canStart Bool)
(declare-const hand Int)
(declare-const limit Int)
(declare-const chosen Int)
(declare-const chosen_next Int)
(declare-const aboutCaller Bool)
(declare-const circlesValid Bool)
(declare-const addsChoice Bool)
(declare-const outcome Outcome)
(declare-const settingChanged Bool)
(declare-const writingSeconds Int)
```

**Ubiquitous — IKI-20-R4.** "The server shall limit the number of chosen cards per player to the match's choice limit, by default half the hand rounded up."

```smt2
(assert (! (and (= limit (div (+ hand 1) 2))
                (<= chosen limit)
                (<= chosen_next limit))
           :named IKI-20-R4))
```

**State-driven — IKI-18-R4.** "While fewer than 2 players are connected, the host's Start button shall be disabled."

```smt2
(assert (! (=> (< connected 2) (not canStart)) :named IKI-18-R4))
```

**Event-driven — IKI-20-R3.** "When the player sets one or more circles on a card, the server shall record the card as chosen."

```smt2
(assert (! (=> (and (= phase Building) aboutCaller circlesValid addsChoice (< chosen limit))
               (and (= outcome Accepted) (= chosen_next (+ chosen 1))))
           :named IKI-20-R3))
```

**Optional feature — IKI-14-R8.** "Where the host changes a setting in the lobby, the server shall apply it only within the limits in the settings table."

```smt2
(assert (! (=> settingChanged
               (and (>= writingSeconds 180) (<= writingSeconds 600)))
           :named IKI-14-R8))
```

**Unwanted behaviour — IKI-20-R5.** "If a player tries to choose a card beyond the limit, then the server shall refuse with ChoiceLimitReached."

```smt2
(assert (! (=> (and (= phase Building) aboutCaller circlesValid addsChoice (>= chosen limit))
               (and (= outcome ChoiceLimitReached) (= chosen_next chosen)))
           :named IKI-20-R5))
```

### Using the converted requirements

**Analysis: why the acceptance rule must say "under the limit".** Suppose the decision table's last row were written carelessly as "accepted when chosen is at most the limit". Converted and added to the three requirements above:

```smt2
(set-option :produce-unsat-cores true)
; careless row: accepted whenever chosen <= limit
(assert (! (=> (and (= phase Building) aboutCaller circlesValid addsChoice (<= chosen limit))
               (= outcome Accepted))
           :named ROW-6-careless))
; scenario: a hand of 12, six already chosen, the player adds a seventh
(assert (! (and (= phase Building) aboutCaller circlesValid addsChoice (= hand 12) (= chosen 6))
           :named SCENARIO))
(check-sat)
(get-unsat-core)
```

Z3 answers `unsat`. The core it returns is a set of statements that cannot all hold; here there are two such sets and Z3 may report either:

- `(IKI-20-R5 ROW-6-careless SCENARIO)` — with six of six chosen, the careless row says the outcome is Accepted while IKI-20-R5 says it is ChoiceLimitReached.
- `(IKI-20-R3 IKI-20-R4 ROW-6-careless SCENARIO)` — the careless row accepts the card, IKI-20-R3 then makes the count seven, and IKI-20-R4 forbids seven.

Either way the report names the careless row. It is corrected to "under the limit", after which the same check is `sat`.

**Proof: the limit can never be exceeded.** IKI-20-R4 states the limit as a requirement. To show the rows actually guarantee it, leave IKI-20-R4's bound out, assume the count was within the limit before the command, and ask whether it can be over the limit afterwards. `unsat` means it cannot.

```smt2
; assumed: IKI-20-R3, IKI-20-R5, the limit definition, and the corrected row 6
(assert (= limit (div (+ hand 1) 2)))
(assert (=> (and (= outcome Accepted) addsChoice) (< chosen limit)))              ; corrected row 6
(assert (=> (not (and (= outcome Accepted) addsChoice)) (<= chosen_next chosen))) ; nothing else adds a choice
(assert (<= chosen limit))            ; within the limit before
(assert (not (<= chosen_next limit))) ; negated claim: over the limit after
(check-sat)   ; expect unsat
```

Because the claim holds after any one command whenever it held before, and a new board starts with nothing chosen, it holds after every sequence of commands.

**Test generation: the smallest refusal case.** Using Z3's optimiser:

```smt2
(assert (and (= phase Building) aboutCaller circlesValid addsChoice (>= chosen limit) (>= hand 1)))
(minimize hand)
(check-sat)
(get-model)   ; for example hand = 1, limit = 1, chosen = 1, outcome = ChoiceLimitReached
```

That model is written as a test case: a hand of one card, already chosen, and an attempt to choose another is refused with `ChoiceLimitReached`.

## Requirements (EARS)

### Vocabulary

- **IKI-47-R1** (Ubiquitous) The formal vocabulary shall be defined once, in `verification/spec/vocabulary.yaml`, giving each symbol its name, SMT type, meaning and the ubiquitous-language term (IKI-34) it stands for.
- **IKI-47-R2** (Ubiquitous) Every state symbol shall have a before form and an after form with the suffix `_next`.
- **IKI-47-R3** (Unwanted behaviour) If a structured requirement uses a symbol that is not in the vocabulary, then the converter shall fail and name the symbol and the requirement id.

### Structured requirements

- **IKI-47-R4** (Ubiquitous) Each requirement in the formal scope (IKI-46) shall have one record in `verification/spec/requirements.yaml` holding its id, its EARS pattern, its English text copied from the ticket, and its parts as expressions over the vocabulary.
- **IKI-47-R5** (Ubiquitous) The pattern in the record shall equal the pattern label on the requirement in its ticket.
- **IKI-47-R6** (Unwanted behaviour) If the English text in a record differs from the text in the ticket, then the converter shall fail and show both, so that the formal and English versions cannot drift apart.
- **IKI-47-R7** (Ubiquitous) Any part of a requirement that is not formalised shall be listed in the record under `not_formalised` with a reason, and shall be covered by another test level (IKI-28).
- **IKI-47-R8** (Unwanted behaviour) If a requirement in the formal scope has no record, then the converter shall fail and name it.

### Conversion

- **IKI-47-R9** (Ubiquitous) The converter shall produce each formula by substituting the record's parts into the template for its pattern, as given in the template table, and shall apply no other transformation.
- **IKI-47-R10** (Ubiquitous) The converter shall emit each formula as an SMT-LIB assertion named with its requirement id, and shall also build it through the Z3 .NET API for use by the runner.
- **IKI-47-R11** (Ubiquitous) Phrases in the phrase table shall always be converted as the table states.
- **IKI-47-R12** (Ubiquitous) Statements about "each" or "every" member of a finite set shall be expanded over the bounds in the rule constants, and the bounds used shall be recorded in the output (IKI-45-R14).
- **IKI-47-R13** (Ubiquitous) A refusal shall always be converted with its frame condition: every state symbol's after form equals its before form.
- **IKI-47-R14** (Event-driven) When multi-step behaviour is analysed, the converter shall copy the before and after symbols for each step, link step n's after symbols to step n+1's before symbols, and apply every event-driven and unwanted-behaviour formula at every step.
- **IKI-47-R15** (Ubiquitous) Conversion shall be deterministic: the same vocabulary, records and constants shall produce byte-identical SMT-LIB output.

### Checking the translation

- **IKI-47-R16** (Event-driven) When a record is added or changed, the converter shall print the formula back as an English sentence built from the template and the symbols' meanings.
- **IKI-47-R17** (Event-driven) When a record is added or changed, the converter shall ask Z3 for one scenario that satisfies the formula with its trigger true, and one that violates it, and print both in the game's terms.
- **IKI-47-R18** (Unwanted behaviour) If no satisfying scenario with the trigger true exists, then the converter shall report the requirement as impossible to satisfy on its own and fail.
- **IKI-47-R19** (Ubiquitous) A change to a record shall be reviewed against the ticket's sentence, the read-back sentence and the two scenarios, by someone other than its author.
- **IKI-47-R20** (Ubiquitous) Vocabulary, records and emitted SMT-LIB files shall be frozen with the tests (IKI-42-R17).

### Using Z3

- **IKI-47-R21** (Ubiquitous) Z3 shall be run only by the `EarsValidator` project on developer machines and in the pipeline, and shall not be referenced by any deployed project.
- **IKI-47-R22** (Ubiquitous) The runner shall offer the commands `analyse`, `prove`, `generate` and `whatif`, each usable locally.
- **IKI-47-R23** (Optional feature) Where `whatif` is run with changed constants, the runner shall rerun analysis and proofs against those values without changing any file, and report which requirement ids would newly conflict or fail.
- **IKI-47-R24** (Ubiquitous) Every Z3 answer shown to a person shall be translated from symbols back to the game's terms using the vocabulary's meanings.
- **IKI-47-R25** (Unwanted behaviour) If Z3 answers `unknown` or exceeds its time limit for any query, then the runner shall treat the query as failed (IKI-45-R9).

### Order and gating

- **IKI-47-R28** (Ubiquitous) The `analyse` command shall run stages 1 to 4 of IKI-46-R31; `prove` and `generate` shall run them first and stop if any fails (IKI-46-R38).
- **IKI-47-R29** (Ubiquitous) Each query the runner sends to Z3 shall be the shared base plus that query's own temporary assertion, added and then removed, so that no query's assertion affects another.
- **IKI-47-R30** (Ubiquitous) A statement proved in one query shall not be assumed in another unless it is an approved requirement record; proved results shall not be fed back as assumptions.

### Writing requirements that convert

- **IKI-47-R26** (Ubiquitous) A requirement intended for the formal scope shall state one trigger or condition and one response, name quantities from the vocabulary, and give limits as numbers.
- **IKI-47-R27** (Unwanted behaviour) If a requirement in the formal scope contains "and" joining two independent responses to different triggers, then review shall split it into two requirements before it is formalised.

## Diagram

The conversion pipeline:

```mermaid
flowchart TD
  T["Ticket: EARS sentence with pattern label<br/>e.g. IKI-20-R5 Unwanted behaviour"] --> AI["Language model drafts condition and response<br/>person approves (IKI-48)"]
  AI --> S["Step 2: structured record<br/>pattern, condition, response"]
  V["Step 1: vocabulary<br/>symbols, types, meanings"] --> S
  S --> K{Checks}
  K -- "unknown symbol" --> X1["Fail: name the symbol"]
  K -- "text differs from ticket" --> X2["Fail: show both texts"]
  K -- "pattern differs from label" --> X3["Fail: show both patterns"]
  K -- ok --> P["Step 3: substitute parts into the pattern's template"]
  P --> E["Step 4: emit named SMT-LIB assertion<br/>and Z3 API expression"]
  E --> B["Step 5a: read back as English"]
  E --> W["Step 5b: Z3 finds one satisfying and one violating scenario"]
  B --> R{"Reviewer: does this say what the ticket says?"}
  W --> R
  R -- no --> S
  R -- yes --> F["Freeze record and SMT file (IKI-42)"]
  F --> U["Used by analysis, proofs and test generation"]
```

From sentence to formula, for one requirement:

```mermaid
flowchart LR
  subgraph English["EARS sentence, IKI-20-R5"]
    E1["If a player tries to choose<br/>a card beyond the limit"]
    E2["then the server shall refuse<br/>with ChoiceLimitReached"]
  end
  subgraph Parts["Structured parts"]
    C["condition:<br/>phase is Building, card about caller,<br/>circles valid, adds a choice,<br/>chosen at or over limit"]
    R["response:<br/>outcome is ChoiceLimitReached,<br/>chosen unchanged"]
  end
  subgraph Formula["SMT assertion named IKI-20-R5"]
    I["condition implies response"]
  end
  E1 --> C
  E2 --> R
  C --> I
  R --> I
```

How Z3 is asked each kind of question:

```mermaid
sequenceDiagram
  participant D as Developer or pipeline
  participant R as EarsValidator runner
  participant Z as Z3
  D->>R: analyse
  R->>Z: Assert all named requirements, check-sat
  alt sat
    Z-->>R: Model
    R-->>D: Consistent
  else unsat
    Z-->>R: Unsat core of requirement ids
    R-->>D: These requirements conflict
  end
  D->>R: prove
  R->>R: Stages 1 to 4 must pass first, else stop
  R->>Z: Assert the approved requirements this proof assumes, check-sat
  Z-->>R: sat, so the assumptions are not contradictory
  R->>Z: Add the negated claim, check-sat
  alt unsat
    Z-->>R: No model exists
    R-->>D: Proved within stated bounds
  else sat
    Z-->>R: Model
    R-->>D: Counterexample in the game's terms
  end
  D->>R: generate
  R->>Z: Assert requirements and one row's condition, minimize, check-sat
  Z-->>R: Smallest model
  R-->>D: Test case written as JSON
```

Two moments in time, for requirements about change:

```mermaid
flowchart LR
  subgraph Before["Before the command: s"]
    b1["phase"]
    b2["chosen"]
    b3["version"]
  end
  subgraph Input["Command and inputs: in"]
    i1["PlaceCard"]
    i2["aboutCaller, circlesValid, addsChoice"]
  end
  subgraph After["After the command: s′"]
    a1["phase_next"]
    a2["chosen_next"]
    a3["version_next"]
    a4["outcome"]
  end
  Before --> Rel["Requirement formulas relate s, in and s′"]
  Input --> Rel
  Rel --> After
```

## Acceptance criteria

- Given the five worked examples, when the converter runs on their records, then the emitted assertions equal the ones shown, apart from spacing (IKI-47-R9, IKI-47-R10).
- Given the careless acceptance row, then `analyse` reports a conflict naming that row and the requirements it contradicts (IKI-20-R5, or IKI-20-R3 with IKI-20-R4); given the corrected row, then it reports consistent (IKI-47-R22, IKI-47-R24).
- Given a record whose text has been edited but the ticket has not, then the converter fails and shows both texts (IKI-47-R6).
- Given a record using the symbol `choosen`, then the converter fails naming it (IKI-47-R3).
- Given the record for IKI-20-R5, then the read-back is an English sentence equivalent to the ticket's, and two scenarios are printed: one refused at the limit, one that would break the rule (IKI-47-R16, IKI-47-R17).
- Given a requirement labelled Event-driven in its ticket but `unwanted` in its record, then the converter fails (IKI-47-R5).
- Given the converter is run twice, then its output is byte-identical (IKI-47-R15).
- Given the deployed server and web projects, then neither references `Microsoft.Z3` (IKI-47-R21).
- Given `whatif --set choiceFraction=0.25`, then the runner reports the effect on IKI-20 and IKI-40 requirements and no file changes (IKI-47-R23).
- Given every requirement in the formal scope of IKI-46, then a record exists and converts without error (IKI-47-R4, IKI-47-R8).
- Given an inconsistent base, then `prove` and `generate` stop after the consistency stage and report nothing as proved or generated (IKI-47-R28).
- Given two queries run one after the other, then the second sees only the shared base and its own assertion (IKI-47-R29, IKI-47-R30).

## Notes and open questions

- The step from English to the structured record is a human judgement and can be wrong. The read-back, the two scenarios and the independent review (IKI-47-R16 to IKI-47-R19) are the safeguards; the dead-rule and consistency checks in IKI-46 catch many remaining mistakes.
- A plain implication `T ⇒ R` is satisfied whenever T is false. That is why every requirement is also checked for a satisfying scenario with its trigger true (IKI-47-R17, and the dead-rule check in IKI-46-R7): otherwise a requirement could pass by never applying.
- EARS says what must happen; it does not by itself say what must stay the same. Frame conditions (IKI-47-R13) are added by the conversion for refusals; for accepted commands the record's response must state what changes, and unmentioned symbols are left unconstrained so that other requirements can speak about them.
- Not everything should be formalised. Wording, layout, performance and infrastructure requirements stay outside the formal scope and are tested by other means.
- The converter itself does not try to understand English: given the same parts it always produces the same formula. Reading the English is done once, in step 2, where a language model drafts the parts and a person approves them under the process in IKI-48. Records can still be written entirely by hand.
- The SMT sketches illustrate the method and must be run and confirmed when the files are created.
- The record's id, pattern and text are copied from the ticket files by the tool; the expressions are drafted as described in IKI-48.
