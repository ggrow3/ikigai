# IKI-49: Specification tools — EARS translator application, Z3 validator and visualiser

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | In Progress |
| Priority | High |
| Story points | 8 |
| Labels | verification, formal-methods, ears, tooling, mutation-testing |
| Component | Pipeline |
| Depends on | IKI-43, IKI-46, IKI-47, IKI-48 |

## Summary

The checks that used to be a script are replaced by two programs, both in the solution `ears/EarsTranslator.slnx` and both separate from the game: `ears`, an application that reads the EARS sentences in the tickets and translates the formalised ones to SMT-LIB, and a Z3 validator that calls `ears` as a separate process and asks Z3 whether the rule tables and the requirements contradict themselves or each other. A small web application shows every step of the translation. A first version exists in `verification/` and has been run against the tickets; what it found is listed under Notes.

## User story

As someone changing a ticket, I want one command that tells me whether my change contradicts any other rule or requirement, and a page that shows how each sentence became a formula, so that I can trust the result and see where it came from.

## Layout

```
ears/                            a repository of its own, in a folder beside Ikigai's (IKI-52-R32)
  EarsTranslator.slnx               the EARS translator's own solution
  Directory.Build.props          the .NET version, in one place
  src/EarsTranslator/               the EARS application (no reference to Z3)
  tests/EarsTranslator.Tests/    unit tests and the Stryker.NET configuration
  src/EarsValidator/             the Z3 validator (references Microsoft.Z3, runs the translator as a process)
  tests/EarsValidator.Tests/     unit tests and the Stryker.NET configuration
  web/                           the translator's own visualiser, its tests and the StrykerJS configuration (IKI-52)
verification/
  Ikigai.SpecTools.slnx          the solution of Ikigai's own spec tools; not part of the game's solution
  Directory.Build.props          the .NET version, in one place
  validate.ps1                   builds the translator and the validator from ears/, and runs the validator
  serve.ps1                      starts the EARS web page on Ikigai's folders, with buttons that run the tools (IKI-52-R24)
  spec/                          vocabulary.yaml, rules.yaml, requirements.yaml, exclusions.yaml, resolved-issues.json
  src/Ikigai.SpecMcp/            the MCP server (runs the translator and the validator as processes)
  tests/Ikigai.SpecMcp.Tests/    unit tests and the Stryker.NET configuration
  tests/Ikigai.Records.Tests/    unit tests and the Stryker.NET configuration
  records.ps1                    builds and runs Ikigai.Records
  src/Ikigai.Records/            writes requirements.yaml from spec/logic.yaml and the ticket sentences
  web/                           Ikigai's checks page: Issues, Z3 checks and Workflow (static page, reads out/)
  out/                           translation.json, translation.smt2, results.json, report.md (generated)
```

## The validator's stages

| Stage | Question put to Z3 | Fails when |
|---|---|---|
| 0 | Does every sentence have the shape of its EARS pattern, and does every record translate? | `ears lint` or `ears translate` reports a problem |
| 1 | Can the rule tables all hold together, and can every row occur? | `unsat` |
| 2 | Can each requirement be satisfied on its own, in the situation it describes? | `unsat` |
| 3 | Can each requirement be satisfied together with the rule tables? | `unsat` |
| 4 | Can all requirements hold together, and can any two that apply at the same moment both be met? | `unsat` |
| 5 | Is there any allowed situation in which no result satisfies every requirement? | `sat`; the model is the situation |

Stages 1 to 4 ask whether a satisfying situation exists. Stage 5 asks the stronger question, for every situation, and is the one that finds conflicts which only appear for particular values. Together they are the consistency stage of IKI-46-R31.

## Requirements (EARS)

### Two programs, two solutions

- **IKI-49-R1** (Ubiquitous) The EARS translator, `EarsTranslator`, and the Z3 validator, `EarsValidator`, shall be two projects in the solution `ears/EarsTranslator.slnx`; no project in that solution shall reference a project outside it, and no game project shall reference either.
- **IKI-49-R2** (Ubiquitous) Every project in the solution shall target .NET 10, with the target framework set once per solution in its `Directory.Build.props`.
- **IKI-49-R3** (Ubiquitous) The `EarsTranslator` project shall not reference Z3, and the `EarsValidator` project shall not read ticket files or record files itself.
- **IKI-49-R4** (Ubiquitous) The validator shall obtain every formula by running the `ears` application as a separate process and reading the `translation.json` it writes.
- **IKI-49-R5** (Unwanted behaviour) If the `ears` application exits with an error, then the validator shall give nothing to Z3, shall report the translator's message, and shall exit with an error.

### The EARS application

- **IKI-49-R6** (Ubiquitous) The `ears lint` command shall read every requirement line in the ticket files and report any sentence that does not have the shape of its labelled pattern, any sentence without "shall", any repeated id and any two identical sentences.
- **IKI-49-R7** (Ubiquitous) The `ears translate` command shall write `translation.json`, holding for each record its parts, its trigger and its formula as SMT-LIB text, and `translation.smt2`, a complete script with one named assertion per record that any SMT solver can run.
- **IKI-49-R8** (Unwanted behaviour) If a record's when or condition mentions a result symbol or an after-form symbol, then the translator shall fail and name the symbol, so that every requirement applies because of the situation and never because of its own outcome.
- **IKI-49-R9** (Ubiquitous) The translator shall split every sentence in the tickets into the clause that says when it applies and the clause that says what must happen, whether or not the sentence has a record.
- **IKI-49-R10** (Ubiquitous) Rule tables in the tickets shall be held as table rules in `verification/spec/rules.yaml`, one rule per table row, each naming the table it was copied from.

### The Z3 validator

- **IKI-49-R11** (Ubiquitous) The validator shall run the stages in the stages table in order, and shall report for each failure the ids involved, their sentences, and where Z3 supplies one, an example situation.
- **IKI-49-R12** (Ubiquitous) Stage 5 shall treat symbols the vocabulary marks as results or as decided by the rules as unknowns to be found, and every other symbol as part of the situation.
- **IKI-49-R13** (Unwanted behaviour) If Z3 answers `unknown`, runs out of time or runs out of memory in any stage, then the validator shall count that stage as failed.
- **IKI-49-R14** (Ubiquitous) The validator shall write `report.md` and `results.json`, each stamped with the base hash (IKI-46-R35), and shall exit with an error unless every stage passed.
- **IKI-49-R15** (State-driven) While any record included in a run has the status draft, the validator shall mark the result as provisional.
- **IKI-49-R16** (Optional feature) Where the validator is run with the approved-only option, it shall leave draft records out of every stage.

### The visualiser

- **IKI-49-R17** (Ubiquitous) The visualiser shall be a web application that reads only the files in `verification/out/` and changes nothing.
- **IKI-49-R18** (Event-driven) When a person selects a requirement, the visualiser shall show, in order, its EARS sentence with the pattern keywords marked, its structured record, the template for its pattern with the read-back sentence, its SMT-LIB assertion with the meaning of each symbol used, and Z3's verdict on it.
- **IKI-49-R19** (Ubiquitous) The visualiser shall show the result of each stage with its findings, the complete SMT-LIB script with a download link, and a searchable table of every sentence split into its two clauses.
- **IKI-49-R20** (Ubiquitous) The visualiser shall show text from the tickets as text only and shall never interpret it as markup.

- **IKI-49-R24** (Ubiquitous) The visualiser shall have an Issues view that lists every open finding of the last run with the sentences involved and the situation Z3 found, followed by the log of issues found earlier and fixed, `verification/spec/resolved-issues.json`.

- **IKI-49-R32** (Ubiquitous) The visualiser shall have a Workflow view that shows, as a flowchart read from top to bottom, the steps for changing a requirement and for changing the tools, and for each check where to go back to when it fails.

### More than one project

- **IKI-49-R25** (Ubiquitous) The `ears` application shall read ticket files named with any project key, and shall not depend on the key `IKI`.
- **IKI-49-R26** (Optional feature) Where several ticket folders are given, separated by semicolons, the tools shall read them as one set, so that a requirement in one project that contradicts a requirement in another is reported like any other contradiction.
- **IKI-49-R27** (Ubiquitous) Requirements from different projects shall be compared only through one shared vocabulary, since two sentences that use different symbols cannot contradict each other formally.

### MCP server

- **IKI-49-R28** (Ubiquitous) A project in Ikigai's own solution `verification/Ikigai.SpecTools.slnx`, `Ikigai.SpecMcp`, shall offer the tools to AI assistants as a Model Context Protocol server over standard input and output, with the tools `ears_lint`, `ears_translate`, `validate`, `list_issues`, `explain_requirement` and `get_smt_script`.
- **IKI-49-R29** (Ubiquitous) The MCP server shall hold no translation or checking logic, and shall do its work by running the `ears` application and the validator as separate processes.
- **IKI-49-R30** (Ubiquitous) Every MCP tool shall accept the ticket folders, the formal spec folder and the output folder as arguments, defaulting to this repository, so that the same server validates any project.
- **IKI-49-R31** (Ubiquitous) The MCP server shall change no ticket and no record; it writes only to the output folder.

### Testing the tools

- **IKI-49-R21** (Ubiquitous) Both tools shall have unit tests, and Stryker.NET shall mutate both with a break threshold of 85 (IKI-43-R15).
- **IKI-49-R22** (Ubiquitous) The visualiser's formatting functions shall be kept in a module without page access, shall have unit tests, and shall be mutated with StrykerJS with a break threshold of 80 (IKI-43-R16).
- **IKI-49-R23** (Ubiquitous) The validator's tests shall include, for every stage, a small specification with a planted contradiction that the stage must report, so that a validator which stops finding contradictions fails its own tests.

## Diagram

```mermaid
flowchart LR
  T["Ticket files<br/>specs/IKI-*.md"] --> E
  S["Formal spec<br/>vocabulary, rules, records"] --> E
  subgraph earsSln ["EarsTranslator solution"]
    E["ears application<br/>lint and translate"]
  end
  subgraph tools ["Ikigai.SpecTools solution"]
    V["Z3 validator<br/>stages 0 to 5"]
  end
  V -- "runs as a separate process" --> E
  E --> J["translation.json"]
  E --> M["translation.smt2"]
  J --> V
  V --> Z["Z3 solver"]
  Z --> V
  V --> R["report.md and results.json"]
  J --> W["Visualiser web application"]
  M --> W
  R --> W
```

```mermaid
sequenceDiagram
  participant P as Person or pipeline
  participant V as Z3 validator
  participant E as ears application
  participant Z as Z3
  P->>V: analyse
  V->>E: lint
  E-->>V: sentence problems, if any
  V->>E: translate
  E-->>V: translation.json and translation.smt2
  loop each stage, 1 to 5
    V->>Z: formulas plus the stage's question
    Z-->>V: sat with a model, unsat with a core, or unknown
  end
  V-->>P: report, results and exit code
```

## Acceptance criteria

- Given the solution, when it is built, then two programs are produced and the `EarsTranslator` project has no reference to Z3 (IKI-49-R1, IKI-49-R3).
- Given a sentence labelled Ubiquitous that begins with "Where", when `ears lint` runs, then it is reported with its id (IKI-49-R6).
- Given a record whose condition mentions `outcome`, when `ears translate` runs, then it fails and names `outcome` (IKI-49-R8).
- Given two table rows that give different card counts for six players, when the validator runs, then stage 1 fails and names both rows (IKI-49-R11).
- Given a default choice limit of half the hand and a requirement that sets it to the whole hand after departures, when the validator runs, then stage 5 fails and gives a hand size for which both cannot hold (IKI-49-R11, IKI-49-R12).
- Given a translation that fails, when the validator runs, then Z3 is not called and the exit code is an error (IKI-49-R5).
- Given draft records, when the validator passes, then the report says the result is provisional (IKI-49-R15).
- Given a requirement selected in the visualiser, then its sentence, record, template, assertion and verdict are shown in that order (IKI-49-R18).
- Given a ticket sentence containing angle brackets, when it is shown in the visualiser, then it appears as typed (IKI-49-R20).
- Given a mutant in the translator's pattern template that no test kills, when Stryker.NET runs, then the mutation score falls and the run fails below 85 (IKI-49-R21).

## Notes and open questions

- First version built and run on 2026-11-25 against all 48 tickets: 535 sentences read, 44 records, 17 table rules. Run it with `verification/validate.ps1`; view the result by serving the project folder and opening `verification/web/`.
- The first run found one mislabelled sentence and five contradictions, all now corrected in the tickets:
  - IKI-46-R4 was labelled Ubiquitous but is an Optional feature sentence.
  - IKI-14-R1 said a match never moves backwards while IKI-14-R9 returns it to the Lobby. IKI-14-R1 now excepts "Play again".
  - IKI-21-R3 gave every player one vote per board in every variant, against the Duo rule IKI-40-R8. IKI-21-R3 now applies to the Standard variant.
  - The settings table gave 45 seconds of voting per board by default, against 20 in the Large group variant (IKI-40-R15). The table now states both.
  - The default choice limit of half the hand contradicted IKI-40-R20 for hands of 2 or 3 cards after departures. IKI-20-R4 and the settings table now except that case.
  - IKI-22-R1 and IKI-22-R2 awarded points for a card that IKI-22-R3 says scores nothing. Both now defer to IKI-22-R3.
- All 44 records are drafts written by a language model and have not been approved by a person, so the passing result is provisional (IKI-48). Approving them is the next step.
- Only 44 of the 535 sentences are formalised. The rest are about layout, wording, performance and infrastructure; `ears lint` checks their shape but Z3 says nothing about them.
- Every project targets .NET 10 (`net10.0` in `Directory.Build.props`) since 2026-11-27, so IKI-49-R2 is met. They targeted .NET 11 from 2026-11-25 until then; the .NET 11 SDK still builds them.
- The program that writes `requirements.yaml` is `Ikigai.Records`, run with `verification/records.ps1`. It reads the drafted logic from `verification/spec/logic.yaml`, which is written by hand, and copies each sentence from its ticket. Rerun it after changing the logic or rewording a formalised sentence; a record keeps its status only while its sentence and logic are unchanged.
- Stage 5 uses Z3's `qsat` tactic, whose running time varies between runs; a timeout is retried with a longer limit (60, 120, then 240 seconds) before it counts as a failure. A passing run takes about a minute; a run with contradictions can take over ten.
- The MCP server was tested over its protocol on 2026-11-25, including a run of the Ikigai tickets together with a one-ticket second project whose requirement contradicted IKI-40-R4; stages 4 and 5 reported it. Register it with `claude mcp add ikigai-spec -- dotnet <path to Ikigai.SpecMcp.dll>`.
- The translator is now a standalone project with its own visualiser (IKI-52). The translation views of IKI-49-R18 and IKI-49-R19 are shown there; Ikigai's page keeps the Issues, Z3 checks and Workflow views and links each requirement id to the translator's visualiser.
- The validator takes an optional `--timeout-ms` (default 20000): the time Z3 is given for one question in stages 1 to 4. Stage 5 allows 3, then 6, then 12 times as long before a timeout counts as a failure.
- Tests and mutation scores on 2026-11-26: the validator has 34 unit tests, including a planted contradiction for every stage (IKI-49-R23), and scores 85.88 with Stryker.NET against a threshold of 85. Most surviving mutants are in the "Z3 could not decide" branches of stages 1 to 4, which no test reaches, and in checks that only save time. On 2026-11-27 the validator moved into the `ears` solution as `EarsValidator` (IKI-52-R20) and scores 86.12 there with the same 34 tests. The MCP server has 40 unit tests, including the server run as a process and spoken to over its protocol, and scored 94.04 before the move; `Ikigai.Records` has 42 and scores 96.93.
- Since 2026-11-29 `verification/spec/rules.yaml` is written by `verification\rules.ps1` from the rule source file `rules/standard.yaml`, and is no longer edited by hand (IKI-50-R4). It still holds one rule for each table row (IKI-49-R10).
- Not yet built: decision tables, reachability, proofs, test generation, `whatif` and drafting (IKI-45, IKI-46, IKI-48).
- Open question: the visualiser is a static page. Should it become a route of the Vue application's developer tools (IKI-30), or stay separate so that it never ships with the game?
