# Ikigai

A card game for finding your ikigai: what you love, what you are good at, what the world needs and what you
can be paid for.

| Folder | What it holds |
|---|---|
| `index.html` | The solo prototype. Open it in a browser. |
| `web/` | The game's web client (Vue and TypeScript). Slice 0 so far: the shell, the gallery and the style guide. |
| `specs/` | The tickets, one Markdown file each, with requirements in EARS. Start at `specs/README.md`. |
| `verification/` | The formal spec of the rules, the scripts that check it, an MCP server and the checks page. |

## Running the client

Needs Node.js 22 or later. The client runs in demo mode, with no server:

    npm install --prefix web
    npm run dev --prefix web

Then open http://localhost:5175/. `npm run build --prefix web` checks types, layers, design tokens and tests, then
builds the static files.

## Checking the specifications

The checks use the EARS translator and Z3 validator, a separate project with its own repository. Check it out as a
folder named `ears` beside this repository, or set the environment variable `EARS_HOME` to where it is. The .NET 10
SDK or later is needed.

    verification\validate.ps1      checks the tickets and looks for contradictions with Z3
    verification\records.ps1       rewrites verification\spec\requirements.yaml after logic.yaml or a ticket changes
    verification\serve.ps1         starts the EARS web page at http://127.0.0.1:5174/ with buttons that run the checks

`validate.ps1` writes its results to `verification/out/`, which the checks page in `verification/web/` reads.
