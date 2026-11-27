# Ikigai

A card game for finding your ikigai: what you love, what you are good at, what the world needs and what you
can be paid for.

| Folder | What it holds |
|---|---|
| `index.html` | The solo prototype. Open it in a browser. |
| `specs/` | The tickets, one Markdown file each, with requirements in EARS. Start at `specs/README.md`. |
| `verification/` | The formal spec of the rules, the scripts that check it, an MCP server and the checks page. |
| `ears/` | Not part of this repository: the EARS translator and Z3 validator, a repository of their own. |

## Checking the specifications

The checks need the EARS repository checked out as the folder `ears/` beside `specs/`, and the .NET 11 SDK.

    verification\validate.ps1      checks the tickets and looks for contradictions with Z3
    verification\records.ps1       rewrites verification\spec\requirements.yaml after logic.yaml or a ticket changes

`validate.ps1` writes its results to `verification/out/`, which the checks page in `verification/web/` reads.
