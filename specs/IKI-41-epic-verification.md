# IKI-41: Verification — frozen tests, mutation, properties and proofs

| Field | Value |
|---|---|
| Type | Epic |
| Epic | — |
| Status | To Do |
| Priority | High |
| Story points | Sum of children |
| Labels | verification, testing |
| Component | Game server, Web client (Vue), Pipeline |
| Depends on | IKI-28, IKI-34 |

## Summary

Four layers of assurance on top of the test plan in IKI-28. Tests are written from the specification and frozen before implementation (IKI-42). Mutation testing with Stryker.NET and StrykerJS checks that those tests would notice a wrong implementation (IKI-43). Property-based tests with FsCheck check the rules over generated inputs (IKI-44). The Z3 solver proves that the rules themselves are consistent, or produces an exact counterexample (IKI-45), and is also used to analyse the specification for conflicts and gaps and to generate test cases from it (IKI-46). How Z3 is used and how EARS sentences are converted to SMT formulas is explained in IKI-47; a language model drafts that conversion for a person to approve (IKI-48).

## User story

As the owner of the game, I want evidence that the rules are sound, that the code follows them, and that the tests would catch it if it did not, so that changes can be made quickly without fear.

## Requirements (EARS)

- **IKI-41-R1** (Ubiquitous) Every rule in the domain model (IKI-34) shall be covered at four levels: example tests, property tests, mutation testing of those tests, and, where the rule can be stated as a logical formula, a solver proof.
- **IKI-41-R2** (Ubiquitous) Each test, property and proof shall cite the requirement ids it verifies, and a traceability report shall be generated from those citations on every pipeline run.
- **IKI-41-R3** (Ubiquitous) Tests for a requirement shall be written and frozen before its implementation begins (IKI-42).
- **IKI-41-R4** (Event-driven) When any verification level fails, the pipeline shall block the merge and name the requirement ids affected.
- **IKI-41-R5** (Ubiquitous) Verification shall run locally with one command per level and need no Azure access.
- **IKI-41-R6** (Unwanted behaviour) If a requirement in IKI-2 to IKI-40 has no test, property or proof citing it, then the traceability report shall list it as uncovered and the release pipeline shall fail.

## Diagram

```mermaid
flowchart TD
  Spec["EARS requirements<br/>IKI-2 to IKI-40"] --> Proof["Z3 proves the rules are consistent<br/>IKI-45"]
  Spec --> Ana["Z3 analyses the specification:<br/>conflicts, gaps, overlaps, dead rules<br/>IKI-46"]
  Ana -- "finding: fix the tickets" --> Spec
  Ana -- "generated test cases" --> Tests
  Spec --> Tests["Example tests and FsCheck properties<br/>IKI-28, IKI-44"]
  Proof -- "counterexample: fix the rule" --> Spec
  Proof -- "proved properties become test oracles" --> Tests
  Tests --> Freeze["Freeze tests<br/>IKI-42"]
  Freeze --> Impl["Implement"]
  Impl --> Run["Run frozen tests"]
  Run -- fail --> Impl
  Run -- pass --> Mut["Mutate: Stryker.NET and StrykerJS<br/>IKI-43"]
  Mut -- "survivors: tests too weak" --> Thaw["Thaw, strengthen tests, refreeze"]
  Thaw --> Run
  Mut -- "score meets threshold" --> Done(["Requirement verified"])
```

```mermaid
flowchart LR
  subgraph Q["What each level answers"]
    A["Z3: are the rules themselves right?"]
    B["FsCheck: does the code obey the rules for any input?"]
    C["Example tests: does the code do what each requirement says?"]
    D["Stryker: would the tests notice if the code were wrong?"]
  end
  A --> B --> C --> D
```

## Acceptance criteria

- Given the traceability report, then each domain rule in IKI-8, IKI-14, IKI-19 to IKI-22 and IKI-40 shows an example test, a property, a mutation score and, where listed in IKI-45, a proof (IKI-41-R1, IKI-41-R2).
- Given a requirement with nothing citing it, then the release pipeline fails and names it (IKI-41-R6).
- Given a fresh clone with the tools installed, then each level runs with its documented command and no network access to Azure (IKI-41-R5).
- All child stories IKI-42 to IKI-49 and IKI-52 are Done.

## Notes and open questions

- Children: IKI-42, IKI-43, IKI-44, IKI-45, IKI-46, IKI-47, IKI-48, IKI-49, IKI-52.
- The Z3 stages run in a fixed order with consistency as a hard gate (IKI-46-R31, IKI-46-R32), and every proof draws its assumptions from the approved requirement records (IKI-45-R18).
- IKI-28 remains the test plan; this epic adds to it and IKI-28 references it.
- What a proof does and does not cover is stated precisely in IKI-45: Z3 proves statements about a model of the rules, and the property tests tie the code to that model.
