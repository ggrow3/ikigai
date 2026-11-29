# IKI-51: Fast UI feedback — delivery slices, demo mode and previews

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | platform, client, developer-experience, delivery |
| Component | Web client, Pipeline |
| Depends on | IKI-16, IKI-30 |

## Summary

The work is ordered so that every step ends with something a person can see and click, and the client can run on its own with sample data, so that screens can be judged long before the server, the database and Azure exist. Three things make this possible: a demo mode that stands in for the server, a gallery of every screen, and a preview address for every pull request.

## User story

As the game's designer, I want to see each screen working in a browser as soon as it is built, so that I can give feedback while it is still cheap to change.

## Delivery slices

Each slice is delivered in this order and is done when the "What you can see" column works in the preview. The tickets named are built for that slice; where a ticket has a client half and a server half, the half is stated.

| Slice | What you can see and click | Tickets | Needs a server |
|---|---|---|---|
| 0 | The application shell, navigation, a gallery listing every planned screen as a placeholder, and the style guide page with the tokens | IKI-30, IKI-53 | No |
| 1 | Solo: start a game and sort dealt cards into the four circles | IKI-2, IKI-3, IKI-4, IKI-8 | No |
| 2 | Solo: the results diagram and summary | IKI-9, IKI-10 | No |
| 3 | Solo: prompt cards, own cards, undo, friend round, keyboard and layout | IKI-5, IKI-6, IKI-7, IKI-12 | No |
| 4 | Multiplayer: every screen from lobby to scores, played alone against simulated players in demo mode | IKI-16 (types), IKI-26, client halves of IKI-17 to IKI-23 | No |
| 5 | Multiplayer: two browser tabs playing a real match against the server on one machine | IKI-14, IKI-15, IKI-25, IKI-33, IKI-34, server halves of IKI-17 to IKI-23 | Yes, local |
| 6 | Games survive a reload, and a dropped player returns to their seat | IKI-11, IKI-24, IKI-32 | Yes, local |
| 7 | The same match on the public address | IKI-27, IKI-31 | Yes, Azure |
| 8 | Two-player and large-group variants, printable sheets, selectable rule sets | IKI-40, IKI-36 to IKI-39, IKI-50 | Yes |
| 9 | Solo: duels between two cards, a second look at a discarded card, and the final cut before the results | IKI-54 | No |
| 10 | Introductions: questions answered in the lobby, read by authors while writing | IKI-57 | Yes |
| 11 | Withdrawn. Patience was built and then removed (IKI-58) | IKI-58 | No |
| 12 | Withdrawn. Sweep was built and then removed (IKI-59) | IKI-59 | No |
| 13 | Anti-ikigai: anti cards written, placed, voted for and revealed beside the ikigai | IKI-60 | Yes |
| 14 | Directions for each way of playing, on a "How to play" page | IKI-61 | No |
| 15 | Solo: the voyage, with its dock, four islands, the card that comes back, the arrival and the logbook; and motion between screens | IKI-62, IKI-63 | No |

The verification tickets (IKI-42 to IKI-49) run alongside every slice: a slice's tests are written and frozen before its code (IKI-42).

## Requirements (EARS)

### Quick local loop

- **IKI-51-R1** (Ubiquitous) The client shall start locally with one command and shall need no server, no database and no Azure resource to do so.
- **IKI-51-R2** (Event-driven) When a component's source file is saved, the running page shall show the change within 2 seconds without a full reload and without losing the screen the person was on.
- **IKI-51-R3** (Ubiquitous) The repository's README shall state the one command that starts the client in demo mode.

### Demo mode

- **IKI-51-R4** (Optional feature) Where the client is started in demo mode, the client shall use an in-memory stand-in in place of the REST API and the hub connection.
- **IKI-51-R5** (Ubiquitous) The stand-in shall implement the same typed interfaces as the real API client and hub connection (IKI-16, IKI-30), so that a change to the message contract that the stand-in does not follow fails the build.
- **IKI-51-R6** (Optional feature) Where the client is in demo mode, the client shall offer simulated players that join, write cards, choose cards and vote on their own, so that one person can play a whole match alone.
- **IKI-51-R7** (Optional feature) Where the client is in demo mode, the client shall show a control that jumps the match to any phase with sample data.
- **IKI-51-R8** (State-driven) While the client is in demo mode, the client shall show a visible "Demo" marker on every screen.
- **IKI-51-R9** (Ubiquitous) The stand-in shall contain no game rules of its own beyond what is needed to move between screens, and shall not be used as evidence that a rule is implemented.

### Screen gallery

- **IKI-51-R10** (Ubiquitous) The client shall have a gallery route that lists every screen of the solo game and of every multiplayer phase, each openable with sample data.
- **IKI-51-R11** (Ubiquitous) The gallery shall show each screen in its empty, typical, full and error states where the screen has them.
- **IKI-51-R12** (Ubiquitous) The gallery shall let a person switch between phone, tablet and desktop widths and between light and dark themes.
- **IKI-51-R13** (Unwanted behaviour) If a screen named in a ticket has no gallery entry, then the client's build check shall fail and name the screen.

### Previews

- **IKI-51-R14** (Event-driven) When a pull request is opened or updated, the pipeline shall deploy the client in demo mode to a preview address and shall post that address on the pull request.
- **IKI-51-R15** (Event-driven) When a pull request is closed, the pipeline shall remove its preview.
- **IKI-51-R16** (Ubiquitous) A preview shall be reachable within 5 minutes of the push that produced it.
- **IKI-51-R17** (Unwanted behaviour) If the client is built for production, then the build shall leave out demo mode, the stand-in, the simulated players and the gallery.

### Order of work

- **IKI-51-R18** (Ubiquitous) Work shall be delivered in the order of the delivery slices table, and a slice shall be done only when what its row says can be seen has been shown working in a preview.
- **IKI-51-R19** (Ubiquitous) For a ticket with a client half and a server half, the client half shall be delivered first against the stand-in, and the server half shall then replace the stand-in without a change to the screens.
- **IKI-51-R20** (Ubiquitous) Feedback given on a preview shall be recorded on the ticket it concerns before that ticket's server half is started.

## Diagram

```mermaid
flowchart LR
  E["Edit a component"] --> H["Page updates in under 2 seconds"]
  H --> G{"Looks right in the gallery?"}
  G -- "no" --> E
  G -- "yes" --> P["Open pull request"]
  P --> D["Pipeline deploys a demo-mode preview"]
  D --> F{"Designer's feedback on the preview"}
  F -- "change it" --> E
  F -- "good" --> S["Build the server half, replace the stand-in"]
```

```mermaid
flowchart TD
  subgraph demo ["Demo mode: no server"]
    UI1["Screens and stores"] --> SI["In-memory stand-in<br/>with simulated players"]
  end
  subgraph real ["Normal mode"]
    UI2["The same screens and stores"] --> API["REST API and SignalR hub"]
  end
  C["Typed contract (IKI-16)"] -. "both implement" .-> SI
  C -. "both implement" .-> API
```

```mermaid
flowchart LR
  S0["0 Shell and gallery"] --> S1["1 Solo sorting"] --> S2["2 Solo results"] --> S3["3 Solo complete"]
  S3 --> S4["4 Multiplayer screens in demo mode"] --> S5["5 Real match, local server"]
  S5 --> S6["6 Saving and reconnecting"] --> S7["7 On Azure"] --> S8["8 Variants, print, rule sets"]
```

## Acceptance criteria

- Given a fresh checkout with no server running, when the one start command is run, then the client opens and a solo game can be played (IKI-51-R1, IKI-51-R3).
- Given the client running locally, when a component's text is changed and saved, then the page shows the new text within 2 seconds and stays on the same screen (IKI-51-R2).
- Given demo mode, when a person creates a room and adds three simulated players, then a whole match can be played to the Scores phase by that one person (IKI-51-R4, IKI-51-R6).
- Given a field added to a hub message in the contract, when the stand-in is not updated, then the client does not compile (IKI-51-R5).
- Given demo mode, then every screen shows the "Demo" marker (IKI-51-R8).
- Given the gallery, then every screen named in IKI-2 to IKI-10 and IKI-17 to IKI-23 has an entry, and removing one makes the build check fail (IKI-51-R10, IKI-51-R13).
- Given a pull request, when it is pushed, then a preview address appears on it within 5 minutes and shows the change (IKI-51-R14, IKI-51-R16).
- Given a production build, when its files are searched, then no demo, stand-in or gallery code is present (IKI-51-R17).
- Given slice 4, when it is shown in a preview, then no server project has been needed to do so (IKI-51-R18, IKI-51-R19).

## Notes and open questions

- A screen is accepted in a preview only after the visual review of IKI-53-R17, and its screen journeys are written then (IKI-28-R12).
- This ticket changes the order of work, not what is built. No rule or screen in another ticket changes.
- The solo game (slices 1 to 3) needs no sign-in step and no server call to be seen: the anonymous identity (IKI-33) is only needed once games are saved in slice 6, and the stand-in supplies a fixed one before then.
- Previews use the preview environments of Azure Static Web Apps (IKI-31). They are the one Azure resource needed before slice 7, and they hold no player data because demo mode stores nothing on a server.
- Demo mode is for looking and clicking. It proves nothing about the rules; that stays with the domain tests, the property tests and the Z3 checks (IKI-41).
- For IKI-51-R17 the build for the public address is `npm run build:public --prefix web`. It is made with demo mode off: the gallery routes are left out, and the stand-in, the simulated players and the demo controls are swapped for empty files. A check then searches the built files for anything of them and fails the build if it finds any. The words of the gallery and the demo controls stay in the one messages module (IKI-30-R6); no code that uses them does.
- Slice 7 was shown working on 2026-11-28 on the `dev` environment: a 3-player match was played from the lobby to the scores at the Static Web App's address, against the Web App and Cosmos DB. One player was a browser and two were scripted players connected over WebSockets. The `prod` environment has not been created.
- Slice 8 is being built in three parts. Part 1, the player-count variants of IKI-40, was shown working on one machine on 2026-11-28: a 2-player match and a 9-player match, each from the lobby to the scores, with one browser and scripted players. Part 2, the printable sheets of IKI-36 to IKI-39, was built on the same day and seen in the browser's preview; nothing has been printed on paper. Part 3, the rule sets of IKI-50, was built on 2026-11-29: the game's numbers are read from a published rule set document, a match keeps the rule set it started under, and the snapshot carries the rule values. There is one published rule set, so the host's choice between rule sets (IKI-50-R9) is not built.
- Open question: should previews be open to anyone with the address, or sit behind a shared password? Open is simpler and is assumed, since a preview holds only sample data.
- Open question: should the simulated players be kept as a "practice against bots" feature for players? Not assumed; IKI-51-R17 removes them from production.
