# IKI-42: Test-freeze workflow — specify, test, freeze, implement, test, mutate

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | verification, testing, process |
| Component | Pipeline |
| Depends on | IKI-28, IKI-31 |

## Summary

The order of work for every requirement: write the tests from the specification, freeze them, implement until they pass, then mutate to check the tests. While tests are frozen, an implementation change cannot alter them, so the tests stay an independent statement of the specification and cannot be bent to fit the code.

## User story

As a reviewer, I want to know that the tests were written from the requirement and not from the implementation, so that a green build means the requirement is met.

## Requirements (EARS)

### Writing and freezing

- **IKI-42-R1** (Ubiquitous) Each test shall carry the requirement ids it verifies in a trait or tag readable by the pipeline (`Requirement=IKI-22-R1`).
- **IKI-42-R2** (Event-driven) When tests for a requirement are written, they shall be merged in a test-only pull request in which the new tests fail or are marked pending, before any implementation of that requirement is merged.
- **IKI-42-R3** (Event-driven) When a test-only pull request is merged, the pipeline shall freeze its test files by recording each file's path and SHA-256 hash, with the requirement ids it covers, in the manifest `tests.freeze.json`.
- **IKI-42-R4** (Ubiquitous) The manifest shall be regenerated only by the freeze command, and the pipeline shall reject a hand-edited manifest by recomputing it.

### Implementing against frozen tests

- **IKI-42-R5** (Ubiquitous) A pull request shall be classified by the pipeline as test-only, implementation-only or specification, from the paths it changes.
- **IKI-42-R6** (Unwanted behaviour) If a pull request changes both frozen test files and implementation files, then the pipeline shall fail it and ask for it to be split.
- **IKI-42-R7** (Unwanted behaviour) If an implementation-only pull request changes, deletes, skips or excludes a frozen test, or changes test configuration so that a frozen test no longer runs, then the pipeline shall fail it.
- **IKI-42-R8** (State-driven) While a requirement's tests are frozen and failing, the pipeline shall report them as expected failures for that requirement and shall not block unrelated work.
- **IKI-42-R9** (Event-driven) When an implementation-only pull request makes every frozen test for a requirement pass, the pipeline shall mark that requirement "implemented, awaiting mutation".

### Testing and mutating

- **IKI-42-R10** (Event-driven) When a requirement is marked "implemented, awaiting mutation", the pipeline shall run mutation testing on the code that requirement's tests cover (IKI-43).
- **IKI-42-R11** (Event-driven) When the mutation score meets the threshold for that code, the pipeline shall mark the requirement "verified".
- **IKI-42-R12** (Unwanted behaviour) If mutants survive below the threshold, then the pipeline shall list them against the requirement and the requirement shall stay "implemented, awaiting mutation".

### Thawing

- **IKI-42-R13** (Event-driven) When tests need to change — to kill surviving mutants, to fix a wrong test, or because the specification changed — the change shall be made in a test-only pull request that states one of those three reasons and cites the requirement ids.
- **IKI-42-R14** (Ubiquitous) A test-only pull request that changes frozen tests shall need approval from a reviewer other than the author of the implementation it tests.
- **IKI-42-R15** (Unwanted behaviour) If a thaw weakens a test — removes an assertion, loosens an expected value, or deletes a case — and the reason given is not a specification change linked to a changed ticket, then the reviewer shall reject it.
- **IKI-42-R16** (Event-driven) When a thaw is merged, the pipeline shall refreeze the changed files and rerun the full test and mutation steps for the affected requirements.

### Scope

- **IKI-42-R17** (Ubiquitous) Freezing shall apply to example tests, FsCheck properties (IKI-44), the shared rule cases (IKI-28-R5), the Z3 proof files (IKI-45), and the formal specification files and generated test cases (IKI-46).
- **IKI-42-R18** (Ubiquitous) Test helpers, builders and fixtures used by frozen tests shall be frozen with them.
- **IKI-42-R19** (Ubiquitous) Screen journey tests and saved diagram images (IKI-28-R9, IKI-28-R15) shall be exempt from being merged before the implementation they test, shall be written when IKI-28-R12 says, and shall be frozen from the moment they are merged.

### Path classification

| Kind | Paths |
|---|---|
| Specification | `specs/**` |
| Test | `server/**/*.Tests/**`, `web/src/**/*.spec.ts`, `web/tests/**`, `verification/**`, shared case files |
| Implementation | everything else under `server/` and `web/src/` |
| Neutral | documentation, pipeline definitions (reviewed separately), `infra/**` |

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Specified: EARS requirement approved
  Specified --> TestsWritten: test-only pull request, tests fail
  TestsWritten --> Frozen: merged, hashes recorded in manifest
  Frozen --> Implemented: implementation-only pull request, frozen tests pass
  Frozen --> Frozen: implementation attempt, tests still fail
  Implemented --> Verified: mutation score meets threshold
  Implemented --> Thawed: mutants survive
  Verified --> Thawed: specification changes or wrong test found
  Frozen --> Thawed: wrong test found
  Thawed --> Frozen: test-only pull request reviewed and merged, refrozen
  Verified --> [*]
```

```mermaid
flowchart TD
  PR([Pull request opened]) --> C{Paths changed}
  C -- "tests only" --> T["Test-only checks"]
  C -- "implementation only" --> I["Implementation checks"]
  C -- "both" --> X["Fail: split the pull request"]
  T --> T1{Touches frozen files?}
  T1 -- no --> T2["New tests must fail or be pending"]
  T1 -- yes --> T3["Needs thaw reason, requirement ids,<br/>independent reviewer"]
  T2 --> F["On merge: freeze, update manifest"]
  T3 --> F
  I --> I1["Recompute hashes of frozen files"]
  I1 --> I2{"All match manifest, none skipped?"}
  I2 -- no --> X2["Fail: frozen test altered"]
  I2 -- yes --> I3["Run tests"]
  I3 --> I4["Run mutation on changed code"]
  I4 --> S["Update requirement status"]
```

## Acceptance criteria

- Given a new requirement, when its tests are merged first, then the manifest gains their hashes and the pipeline shows them as expected failures (IKI-42-R2, IKI-42-R3, IKI-42-R8).
- Given an implementation pull request that edits one character of a frozen test, then the pipeline fails with "frozen test altered" and names the file (IKI-42-R7).
- Given an implementation pull request that adds a skip attribute, or narrows the test filter so a frozen test does not run, then the pipeline fails (IKI-42-R7).
- Given a pull request touching both `Ikigai.Domain` and `Ikigai.Domain.Tests`, then the pipeline fails and asks for a split (IKI-42-R6).
- Given a manifest edited by hand to match an altered test, then the pipeline's recomputation detects the alteration (IKI-42-R4).
- Given all frozen tests for IKI-22-R1 pass and the mutation score is met, then the status report shows IKI-22-R1 as verified (IKI-42-R9, IKI-42-R11).
- Given two surviving mutants in the scoring code, then they are listed under the requirement and a thaw adds tests that kill them (IKI-42-R12, IKI-42-R13, IKI-42-R16).
- Given a thaw that deletes an assertion with the reason "kill mutants", then review rejects it (IKI-42-R15).

## Notes and open questions

- "Freeze" means the tests are fixed while implementation proceeds; it does not mean they can never change. The thaw path keeps every change to them deliberate, reviewed and separate from the code under test.
- The same author may write tests and implementation, in separate pull requests; the independent review requirement applies to thaws.
- Refactoring that changes no behaviour needs no thaw, because frozen tests are written against public behaviour, not internals.
- Open question: should the manifest be signed, or is recomputation in the pipeline enough? This ticket assumes recomputation.
