# IKI-43: Mutation testing with Stryker.NET and StrykerJS

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | verification, testing, mutation |
| Component | Game server, Web client (Vue), Pipeline |
| Depends on | IKI-28, IKI-42 |

## Summary

Mutation testing makes small deliberate faults (mutants) in the code and reruns the tests. A mutant the tests fail on is killed; one they pass on has survived and marks a gap in the tests. Stryker.NET mutates the C# backend and StrykerJS mutates the TypeScript and Vue client.

## User story

As a developer, I want to know which lines my tests would not notice being wrong, so that I can trust a green build.

## Requirements (EARS)

### Tools and configuration

- **IKI-43-R1** (Ubiquitous) The backend shall be mutation tested with Stryker.NET, installed as a local .NET tool and configured in `server/stryker-config.json`.
- **IKI-43-R2** (Ubiquitous) The client shall be mutation tested with StrykerJS using its Vitest runner, configured in `web/stryker.config.json`.
- **IKI-43-R3** (Ubiquitous) Each configuration shall mutate only implementation code, as in the scope table, and shall exclude tests, generated code, data modules and start-up code.
- **IKI-43-R4** (Ubiquitous) Each configuration shall set the break threshold from the threshold table, so that the tool exits with an error when the mutation score is below it.
- **IKI-43-R5** (Ubiquitous) Each run shall produce an HTML report and a JSON report, published as pipeline artefacts.

### When it runs

- **IKI-43-R6** (Event-driven) When an implementation pull request is opened, the pipeline shall mutate only the code changed since the main branch, using Stryker.NET's `since` option and StrykerJS's incremental mode.
- **IKI-43-R7** (Event-driven) When a change is merged to the main branch, and once every night, the pipeline shall run full mutation testing of every project in scope.
- **IKI-43-R8** (Unwanted behaviour) If a mutation score is below its break threshold, then the pipeline shall fail and list the surviving mutants with file, line and mutation.

### Dealing with survivors

- **IKI-43-R9** (Event-driven) When a mutant survives, the developer shall either add a test that kills it through a thaw (IKI-42-R13) or record it as equivalent.
- **IKI-43-R10** (Ubiquitous) A mutant recorded as equivalent shall be suppressed with an in-source Stryker comment that states why no test can tell the difference, and the suppression shall be reviewed.
- **IKI-43-R11** (Unwanted behaviour) If suppressed mutants exceed 3 percent of the mutants in a project, then the pipeline shall fail.
- **IKI-43-R12** (Ubiquitous) Mutants that time out shall be counted as killed, and mutants with no covering test shall be counted as survived.

### Reporting

- **IKI-43-R15** (Ubiquitous) Stryker.NET shall also mutate the specification tools, `EarsTranslator` and `EarsValidator` (IKI-49), with a break threshold of 85, since a translator or validator that is wrong makes every later check worthless.
- **IKI-43-R16** (Ubiquitous) StrykerJS shall also mutate the visualiser's formatting module (IKI-49-R22) with a break threshold of 80.
- **IKI-43-R13** (Ubiquitous) The pipeline shall record each project's mutation score per run and show its trend on the quality dashboard.
- **IKI-43-R14** (Event-driven) When a full run finishes, the pipeline shall map surviving mutants to requirement ids, through the tests that cover the mutated lines, and add them to the traceability report (IKI-41-R2).

### Scope and thresholds

| Project | Tool | Mutated | High | Low | Break |
|---|---|---|---|---|---|
| `Ikigai.Domain` | Stryker.NET | all | 95 | 90 | 85 |
| `Ikigai.Application` | Stryker.NET | handlers, view builders | 85 | 75 | 70 |
| `Ikigai.Infrastructure`, `Ikigai.Api` | Stryker.NET | not mutated in pull requests; nightly, report only | — | — | — |
| `web/src/domain` | StrykerJS | all | 95 | 90 | 85 |
| `web/src/application` | StrykerJS | all | 85 | 75 | 70 |
| `web/src/presentation` | StrykerJS | script logic only; nightly, report only | — | — | — |

### Configuration sketches

`server/stryker-config.json`:

```json
{
  "stryker-config": {
    "project": "Ikigai.Domain.csproj",
    "test-projects": ["../Ikigai.Domain.Tests/Ikigai.Domain.Tests.csproj"],
    "reporters": ["html", "json", "progress"],
    "thresholds": { "high": 95, "low": 90, "break": 85 },
    "mutate": ["**/*.cs", "!**/*.g.cs"]
  }
}
```

`web/stryker.config.json`:

```json
{
  "testRunner": "vitest",
  "mutate": ["src/domain/**/*.ts", "src/application/**/*.ts", "!src/**/*.spec.ts"],
  "reporters": ["html", "json", "clear-text", "progress"],
  "thresholds": { "high": 95, "low": 90, "break": 85 },
  "incremental": true
}
```

### Commands

```powershell
dotnet tool restore
```

```powershell
dotnet stryker --config-file server/stryker-config.json
```

```powershell
npx stryker run
```

## Diagram

```mermaid
flowchart TD
  A([Tests pass on unmodified code]) --> B["Stryker creates mutants:<br/>flip a comparison, change a constant,<br/>remove a statement, negate a condition"]
  B --> C["Run the covering tests against each mutant"]
  C --> D{Result}
  D -- "a test fails" --> K["Killed"]
  D -- "tests time out" --> K
  D -- "all tests pass" --> S["Survived"]
  D -- "no test covers it" --> S
  K --> E["Score = killed / (killed + survived)"]
  S --> E
  E --> F{Score at or above break threshold?}
  F -- yes --> G(["Pass, publish report"])
  F -- no --> H["Fail, list survivors by requirement"]
  H --> I{Can a test tell the mutant apart?}
  I -- yes --> J["Thaw: add a test that kills it (IKI-42)"]
  I -- no --> L["Record as equivalent with a reason"]
  J --> A
  L --> A
```

### Examples of mutants this must kill

| Rule | Original | Mutant | Test that kills it |
|---|---|---|---|
| Choice limit (IKI-20-R4) | `chosen >= limit` | `chosen > limit` | Hand of 12: seventh choice refused |
| Scoring (IKI-22-R2) | `votes * 2` | `votes * 1` | Worked example totals 14 |
| Own-card vote (IKI-21-R5) | `card.Author == voter` | `card.Author != voter` | Author's vote for own card refused, other's accepted |
| Allocation (IKI-19-R2) | `(a + s + i) % 4` | `(a + s - i) % 4` | Each subject gets 3 of each circle with 4 players |
| Phase order (IKI-14-R1) | `next > current` | `next >= current` | Advancing twice does not repeat a phase |
| Card text (IKI-5-R7) | `length > 80` | `length >= 80` | 80 characters accepted, 81 cut |

## Acceptance criteria

- Given the domain project with full tests, when Stryker.NET runs, then the score is at or above 85 and an HTML report is published (IKI-43-R1, IKI-43-R4, IKI-43-R5).
- Given `web/src/domain`, when StrykerJS runs with the Vitest runner, then the score is at or above 85 (IKI-43-R2, IKI-43-R4).
- Given the boundary test for 80 characters is removed in a trial branch, then the `>` to `>=` mutant survives and the run fails naming it (IKI-43-R8).
- Given a pull request changing one domain file, then only mutants in that file's changes are run (IKI-43-R6).
- Given a mutant suppressed without a reason, then review rejects it; given suppressions above 3 percent, then the pipeline fails (IKI-43-R10, IKI-43-R11).
- Given a full run, then the traceability report lists surviving mutants under requirement ids (IKI-43-R14).
- Each mutant in the examples table is killed by a frozen test.

## Notes and open questions

- Mutation testing is slow; restricting pull requests to changed code and running everything nightly keeps feedback within a few minutes.
- Option names and defaults should be confirmed against the current Stryker.NET and StrykerJS documentation when the configuration files are created; the sketches above show intent.
- Open question: publish reports to the Stryker dashboard, or keep them as pipeline artefacts only? This ticket assumes artefacts only.
