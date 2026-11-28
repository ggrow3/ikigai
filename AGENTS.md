# Working in this repository

Ikigai is a card game. The repository holds the solo prototype (`index.html`), the tickets (`specs/`), the tools
that check the tickets (`verification/`), the web client (`web/`) and the game server (`server/`). Rule cases that
both the client and the server must pass are in `shared/`. The Azure templates and the pipeline are in `infra/` and
`.github/workflows/`.

## Tickets

- Tickets are Markdown files in `specs/`, one per ticket. They are never created in Jira or any other tracker.
- A requirement is one line: `- **IKI-12-R3** (Event-driven) When ..., the game shall ...`. The label must be one
  of Ubiquitous, Event-driven, State-driven, Optional feature, Unwanted behaviour, and the sentence must have that
  pattern's shape.
- A new requirement takes the next free number in its ticket. Never renumber or reuse an id.
- Every ticket keeps its sections: Summary, User story, Requirements (EARS), Diagram, Acceptance criteria, Notes.
  Each acceptance criterion cites the requirement ids it checks.
- When a change makes two tickets disagree, fix both in the same change.
- A new ticket is added to the index table and the points total in `specs/README.md`.

## Checking the tickets

The checks use the EARS tools, a separate repository expected in a folder named `ears` beside this one, or
wherever the environment variable `EARS_HOME` points.

    verification\validate.ps1 -ApprovedOnly    sentence shapes, then contradictions with Z3
    verification\records.ps1                   rewrites requirements.yaml after logic.yaml or a ticket changes
    verification\rules.ps1                     rewrites rules.yaml from rules\standard.yaml, validates, then publishes the rule set
    verification\rules.ps1 -Check              says whether rules.yaml and the published rule set match rules\standard.yaml,
                                               and whether the rule set's stamp is for the current base hash
    verification\serve.ps1                     the EARS page at http://127.0.0.1:5174/
    dotnet test verification\Ikigai.SpecTools.slnx
    npm run dev --prefix web                   the client in demo mode at http://localhost:5175/
    npm run build --prefix web                 types, layer and token checks, tests, then the build
    npm run build:public --prefix web          the same, with demo mode off; needs VITE_API_BASE_URL and VITE_HUB_BASE_URL
    az bicep build --file infra\main.bicep     compiles the Azure templates; changes nothing in Azure
    dotnet test server\Ikigai.slnx              the server's rule tests and hub tests
    dotnet run --project server\src\Ikigai.Api --launch-profile local    the game server at http://localhost:5080/
    npm run dev:server --prefix web            the client against that server at http://localhost:5176/

- Run `validate.ps1` after changing any ticket. It must end with `RESULT: PASSED`.
- Stage 5 sometimes times out at random. A timeout is a failure, not a pass: run it again.
- The logic of a requirement is written in `verification/spec/logic.yaml`. Never edit
  `verification/spec/requirements.yaml` by hand except its `status` lines; run `records.ps1` instead.
- After rewording a sentence that has logic, run `records.ps1`. Its record goes back to draft.
- The game's numbers are written in `rules/standard.yaml` and nowhere else (IKI-50). Never edit
  `verification/spec/rules.yaml`, a file in `rules/published/` or `web/src/domain/match/standardRules.ts` by hand;
  run `rules.ps1` instead. To change a number, raise the version in the source file: a published version never changes.
- After `requirements.yaml`, the vocabulary or the exclusions change, run `rules.ps1`: the base hash has changed,
  and the build fails until the standard rule set is validated and published again (IKI-50-R16).
- Domain code reads every rule number through `IRuleSet`. Do not write one as a literal.

## Approval is a person's decision

- You may draft or change a record's logic. You must never set a record's `status` to `approved`, in the file
  or through the page. Leave it as draft and say which records need review.

## Design rules for the game's code

- Both the server (.NET) and the client (Vue, TypeScript) use domain-driven design with one shared language.
  Use the terms in the ubiquitous language table of `specs/IKI-34-domain-model-ddd.md` for every name.
- Domain code imports nothing from any other layer, framework, browser or network.
- The server alone decides what happens in a match. The client's Match context is a read model: it never
  scores, deals or advances a phase.
- Components and views take every colour, size and spacing from a design token (IKI-53).
- Work in the order of the delivery slices in `specs/IKI-51-fast-ui-feedback-delivery-slices.md`.

## Tests

- Tests for a rule are written and merged before the code that makes them pass, then frozen (IKI-42).
  Never change, skip or delete a frozen test to make code pass. If a test is wrong, say so and stop.
- Screen journeys (Playwright) are the exception: they are written once a screen has been seen and accepted.
- Find elements in screen tests by role and visible name, never by CSS class or id.

## Working habits

- Write in plain English, in short sentences. No jargon the tickets do not already use.
- Commit only when asked. Do not create resources in Azure, and never delete one unless told exactly which.
- Report a check that failed as failed, with its output.
