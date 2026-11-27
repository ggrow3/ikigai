# IKI-52: EARS translator as a standalone project with its own visualiser

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-41 |
| Status | In Progress |
| Priority | High |
| Story points | 5 |
| Labels | verification, ears, tooling, reuse |
| Component | Pipeline |
| Depends on | IKI-47, IKI-49 |

## Summary

The EARS translator is a project of its own, not part of Ikigai. It lives in `ears/` with its own solution, its own tests and its own web visualiser, and it mentions Ikigai nowhere. The Z3 validator is a second program in the same solution, and the only one that depends on a solver. Ikigai is one user of both: Ikigai's script and MCP server run the two programs, and Ikigai's checks page links to the translator's visualiser and uses its formatting module. Any other project with EARS tickets can use the translator the same way.

## User story

As someone with EARS requirements in another project, I want the translator and a page that shows its work as one self-contained project, so that I can use it without taking Ikigai or a solver with it.

## Layout

```
ears/                              the EARS translator project
  EarsTranslator.slnx              its solution
  Directory.Build.props            the .NET version, in one place
  src/EarsTranslator/              the program: ears lint, ears translate
  tests/EarsTranslator.Tests/      unit tests and the Stryker.NET configuration
  src/EarsValidator/               the Z3 validator: runs the translator, then asks Z3
  tests/EarsValidator.Tests/       unit tests and the Stryker.NET configuration
  web/                             its visualiser: index.html, app.js, format.js, tests, StrykerJS configuration
verification/                      Ikigai's use of it
  validate.ps1                     builds the translator and the validator, then runs the validator on Ikigai's tickets
  src/Ikigai.SpecMcp/              the MCP server
  web/                             Ikigai's checks page: Issues, Z3 checks, Workflow, and a link to the translator's visualiser
```

## Requirements (EARS)

### A project of its own

- **IKI-52-R1** (Ubiquitous) The EARS translator shall be a project named `EarsTranslator` in the folder `ears/`, with the solution `ears/EarsTranslator.slnx`, its own tests and its own visualiser.
- **IKI-52-R2** (Ubiquitous) No file in `ears/` shall name Ikigai, an Ikigai ticket or an Ikigai symbol, and no project in `ears/` shall reference a project outside it.
- **IKI-52-R3** (Ubiquitous) The translator shall have no dependency on Z3 or any other solver.
- **IKI-52-R4** (Ubiquitous) The translator shall write `translation.json` and `translation.smt2` to the output folder it is given, and those two files shall be its whole interface to other programs.
- **IKI-52-R5** (Ubiquitous) The translator shall read tickets with any project key and from several folders at once (IKI-49-R25, IKI-49-R26).

### Its visualiser

- **IKI-52-R6** (Ubiquitous) The translator's visualiser shall be a static web page in `ears/web/` that reads only `translation.json` and `translation.smt2` and changes nothing.
- **IKI-52-R7** (Event-driven) When a person selects a requirement, the visualiser shall show, in order, its EARS sentence with the pattern keywords marked, its structured record, the template for its pattern with the read-back sentence, and its SMT-LIB assertion with the meaning of each symbol used.
- **IKI-52-R8** (Ubiquitous) The visualiser shall show the complete SMT-LIB script with a download link, a searchable table of every sentence split into its two clauses, and a table of the five EARS patterns with the sentence shape and formula of each.
- **IKI-52-R9** (Optional feature) Where the page address names an output folder with `?out=`, the visualiser shall read that folder, and shall otherwise read `../out/`.
- **IKI-52-R10** (Unwanted behaviour) If the `?out=` value is not a path on the same site, then the visualiser shall ignore it and read `../out/`.
- **IKI-52-R11** (Event-driven) When the page address ends with `#` and a requirement id, the visualiser shall open on that requirement, so that other pages can link straight to one translation.
- **IKI-52-R12** (Ubiquitous) The visualiser shall show nothing about any solver's verdict.
- **IKI-52-R13** (Ubiquitous) The translator's visualiser shall escape every piece of ticket text before placing it on the page, as IKI-49-R20 requires of Ikigai's page.

### How Ikigai uses it

- **IKI-52-R14** (Ubiquitous) Ikigai's script and MCP server shall use the translator and the validator only by running their programs as separate processes and reading the files they write.
- **IKI-52-R20** (Ubiquitous) The Z3 validator shall be a project named `EarsValidator` in the solution `ears/EarsTranslator.slnx`, with its own tests, and shall be the only project in `ears/` that depends on a solver.
- **IKI-52-R21** (Ubiquitous) The `EarsValidator` program shall obtain its formulas only by running the `EarsTranslator` program as a separate process (IKI-49-R4), so that IKI-52-R3 stays true of the translator.
- **IKI-52-R15** (Ubiquitous) Ikigai's checks page shall not show translation steps itself, and shall link every requirement id it shows to that requirement in the translator's visualiser.
- **IKI-52-R16** (Ubiquitous) Ikigai's checks page shall take its text-escaping function from the translator visualiser's formatting module and shall hold no copy of it.
- **IKI-52-R17** (Ubiquitous) The script `verification/validate.ps1` shall build the translator and the validator from `ears/` before it runs the validator.

### Testing

- **IKI-52-R18** (Ubiquitous) The translator shall have unit tests in its own solution and shall be mutated with Stryker.NET with a break threshold of 85 (IKI-43-R15).
- **IKI-52-R19** (Ubiquitous) The visualiser's formatting functions, including the choice of output folder, shall be kept in a module without page access, shall have unit tests, and shall be mutated with StrykerJS with a break threshold of 80 (IKI-43-R16).

## Diagram

```mermaid
flowchart LR
  subgraph ears ["ears/ : the EARS translator project"]
    P["EarsTranslator program<br/>lint and translate"]
    W["Translator visualiser<br/>ears/web"]
    T["Tests, Stryker.NET, StrykerJS"]
  end
  subgraph iki ["Ikigai"]
    TK["Tickets<br/>specs/"]
    FS["Formal spec<br/>verification/spec"]
    V["Z3 validator"]
    C["Checks page<br/>verification/web"]
    O["Output folder<br/>verification/out"]
  end
  TK --> P
  FS --> P
  V -- "runs as a process" --> P
  P --> O
  O --> V
  O --> W
  O --> C
  C -- "links each id to" --> W
```

```mermaid
sequenceDiagram
  participant U as Person
  participant C as Ikigai checks page
  participant W as Translator visualiser
  participant O as Output folder
  U->>C: Open the checks page
  C->>O: Read results.json and translation.json
  C-->>U: Issues and stage results
  U->>C: Click a requirement id in a finding
  C->>W: Open the translator's page on IKI-20-R4
  W->>O: Read translation.json and translation.smt2
  W-->>U: Sentence, record, template and SMT assertion
```

## Acceptance criteria

- Given the folder `ears/`, when its files are searched for "Ikigai" and "IKI-", then nothing is found (IKI-52-R2).
- Given the translator's solution alone on a machine without Z3, when it is built and its tests are run, then they pass (IKI-52-R1, IKI-52-R3).
- Given the translator run on a tickets folder, then the output folder holds `translation.json` and `translation.smt2` and nothing else from the translator (IKI-52-R4).
- Given the address `ears/web/?out=/verification/out/#IKI-20-R4`, then the page opens on IKI-20-R4 and shows its four steps (IKI-52-R7, IKI-52-R9, IKI-52-R11).
- Given the address `ears/web/?out=https://example.com/`, then the page reads `../out/` and loads nothing from that site (IKI-52-R10).
- Given an open finding on Ikigai's checks page, when one of its ids is clicked, then the translator's visualiser opens on that requirement (IKI-52-R15).
- Given the translator's visualiser, then no verdict, stage or solver name appears on it (IKI-52-R12).
- Given a mutant in the translator's pattern template that no test kills, when Stryker.NET runs, then the run fails below 85 (IKI-52-R18).

## Notes and open questions

- This ticket takes over the translation views first specified in IKI-49-R18 and IKI-49-R19: they are now shown by the translator's visualiser. Ikigai's page keeps the Issues, Z3 checks and Workflow views.
- The translator's script file was renamed from `ikigai.smt2` to `translation.smt2`, and its project from `Ikigai.Ears` to `EarsTranslator`, so that nothing in it is tied to Ikigai.
- Both pages are static and are served from the repository root by any local web server; Ikigai's page reaches the translator's module by a relative path. If the translator moves to its own repository, that path becomes a package or a copied build step.
- Tests and mutation scores on 2026-11-26: the translator has 184 unit tests and scores 92.36 with Stryker.NET (threshold 85); the visualiser's formatting module has 33 tests and scores 95.89 with StrykerJS (threshold 80). The validator, moved here on 2026-11-27, has 34 unit tests and scores 86.12 (threshold 85).
- Open question: move `ears/` to its own repository and consume it as a .NET tool package? Not done; it stays a folder beside Ikigai until a second project uses it.
- Open question: `Ikigai.Records` (`verification/src/Ikigai.Records`), which writes the Ikigai records, is Ikigai's and stays there. A general record editor could later belong to the translator project.
