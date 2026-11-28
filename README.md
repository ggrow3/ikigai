# Ikigai

A card game for finding your ikigai: what you love, what you are good at, what the world needs and what you
can be paid for.

| Folder | What it holds |
|---|---|
| `index.html` | The solo prototype. Open it in a browser. |
| `web/` | The game's web client (Vue and TypeScript). |
| `server/` | The game server (.NET): the match hub, the REST API and the rules. |
| `shared/` | Rule cases that both the client and the server must pass. |
| `infra/` | The Bicep templates for Azure, and how to deploy. Start at `infra/README.md`. |
| `specs/` | The tickets, one Markdown file each, with requirements in EARS. Start at `specs/README.md`. |
| `verification/` | The formal spec of the rules, the scripts that check it, an MCP server and the checks page. |

## Running the client

Needs Node.js 22 or later. The client runs in demo mode, with no server:

    npm install --prefix web
    npm run dev --prefix web

Then open http://localhost:5175/. `npm run build --prefix web` checks types, layers, design tokens and tests, then
builds the static files.

## Running a real match on one machine

Needs the .NET 10 SDK or later. Start the game server, then the client against it, each in a terminal of its own:

    dotnet run --project server/src/Ikigai.Api --launch-profile local
    npm run dev:server --prefix web

Then open http://localhost:5176/play. A match needs 3 to 8 players. To play several players in one browser, give
each tab a seat name of its own: `http://localhost:5176/play?seat=a`, `?seat=b`, `?seat=c`.

Started this way the server keeps rooms, players and saved solo games as files in `server/src/Ikigai.Api/.data`,
with the key that signs player tokens beside them, so a match and a solo game are still there after the server
restarts. The folder is not in source control; delete it to start afresh. Without the `local` profile the server
keeps everything in memory. `dotnet test server/Ikigai.slnx` runs the server's tests.

## Printing the game

Open http://localhost:5175/print, or "Print the game" on the home screen. Choose what to print and press Print: the
browser's own print dialog does the rest, and "Save as PDF" there gives a file. Set the scale to 100% or Actual
size, so that the cards measure 63 by 88 mm.

## Putting the game on a public address

`infra/README.md` says how to create the Azure resources and deploy to them, step by step. The build of the client
for the public address has demo mode off and must be told where the game server is:

    npm run build:public --prefix web      needs VITE_API_BASE_URL and VITE_HUB_BASE_URL

    bash infra/smoke.sh http://localhost:5080 http://localhost:5176     the smoke test, here against one machine

## Changing the rules

The game's numbers are in `rules/standard.yaml`: the cards for each number of players, the points, the timers and
the choice limit. To change one, change it there, raise `version`, and run `verification\rules.ps1`. That writes the
validator's tables, runs the validator, and only if it passes writes the new rule set document to `rules/published/`.
The server uses the newest version that has passed. A match already being played keeps the version it started with.

The published rule set is stamped with the base hash of the requirements it passed under. When a requirement record,
the vocabulary or the exclusions change, that stamp is out of date: run `verification\rules.ps1` again. Until then
`verification\rules.ps1 -Check` and the tests of the rule set tool fail.

## Checking the specifications

The checks use the EARS translator and Z3 validator, a separate project with its own repository. Check it out as a
folder named `ears` beside this repository, or set the environment variable `EARS_HOME` to where it is. The .NET 10
SDK or later is needed.

    verification\validate.ps1      checks the tickets and looks for contradictions with Z3
    verification\records.ps1       rewrites verification\spec\requirements.yaml after logic.yaml or a ticket changes
    verification\rules.ps1         makes the validator's rule tables and the server's rule set from rules\standard.yaml
    verification\serve.ps1         starts the EARS web page at http://127.0.0.1:5174/ with buttons that run the checks

`validate.ps1` writes its results to `verification/out/`, which the checks page in `verification/web/` reads.
