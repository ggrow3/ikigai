# IKI-25: Server authority, validation, privacy and content safety

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | multiplayer, security, privacy |
| Component | Game server |
| Depends on | IKI-15, IKI-16, IKI-33 |

## Summary

The server enforces every rule, hides what a player should not see, limits abuse, and keeps as little personal data as possible for as short a time as possible.

## User story

As a player, I want the game to be fair and my words to stay within my group, so that I can write freely about my friends.

## Requirements (EARS)

- **IKI-25-R1** (Ubiquitous) The server shall identify the caller of every command from the authenticated connection and shall ignore any player id supplied in a payload.
- **IKI-25-R2** (Ubiquitous) The server shall check every command against the current phase, the caller's role and the domain rules before changing state.
- **IKI-25-R3** (Ubiquitous) The server shall withhold a card's author from every client until Reveal, and after Reveal where "Show authors" is off.
- **IKI-25-R4** (Ubiquitous) The server shall withhold other players' slot text, hands and votes until the phase in which the rules make them public.
- **IKI-25-R5** (Ubiquitous) The server shall validate and clean all text on receipt: display names 1 to 20 characters, card text 1 to 80 characters, control characters removed.
- **IKI-25-R6** (Ubiquitous) The client shall render all player-supplied text as text and never as markup.
- **IKI-25-R7** (Unwanted behaviour) If a connection sends more than 10 commands in one second, then the server shall refuse the excess with `RateLimited`.
- **IKI-25-R8** (Optional feature) Where the host removes a card during Voting or Reveal, the server shall hide it from everyone and exclude it from scoring.
- **IKI-25-R9** (Ubiquitous) The server shall store no personal data other than display names, card text and introduction answers (IKI-57), and shall delete all three with the room (IKI-24-R11).
- **IKI-25-R10** (Ubiquitous) The server shall not write display names or card text to logs or telemetry.
- **IKI-25-R11** (Ubiquitous) The server shall accept hub and API calls only from the application's own web origin and only over HTTPS.
- **IKI-25-R12** (Ubiquitous) The join screen shall state that the people in the room will see what you write and that rooms are deleted after 24 hours.

## Diagram

```mermaid
sequenceDiagram
  participant C as Client
  participant H as MatchHub
  participant A as Command handler
  participant D as Room aggregate
  C->>H: Command with payload
  H->>H: Rate limit per connection
  alt Over the limit
    H-->>C: RateLimited
  else Within the limit
    H->>A: Command plus player id from the connection
    A->>A: Validate and clean text
    A->>D: Apply
    D->>D: Check phase, role and rules
    alt Rule broken
      D-->>A: Violation
      A-->>C: ok false with error code
    else Accepted
      D-->>A: Domain events
      A->>A: Build per-player views, strip hidden fields
      A-->>C: ok true, then events
    end
  end
```

## Acceptance criteria

- Given a payload carrying another player's id, then the command acts as the caller and the supplied id has no effect (IKI-25-R1).
- Given a recording of all messages to one device during Writing, Building and Voting, then it contains no author id, no other player's slot text and no vote tallies (IKI-25-R3, IKI-25-R4).
- Given card text containing `<script>`, then it is displayed literally on every screen (IKI-25-R6).
- Given 50 commands sent in one second from one connection, then at most 10 are applied (IKI-25-R7).
- Given a match's logs and telemetry, then a search for a display name or a card's text finds nothing (IKI-25-R10).
- Given a hub connection attempt from another web origin, then it is rejected (IKI-25-R11).
- Given a room 24 hours after its last activity, then its document, names and cards are gone from the store (IKI-25-R9).

## Notes and open questions

- This is a game between friends; there is no automated moderation of text. The host's remove control is the safeguard.
- Open question: is an optional word filter wanted for public or school settings?
- For IKI-25-R10 the record of a command (IKI-27-R8) is made without reading the command's arguments, and a test plays part of a match and searches everything the server logged for the name and the card text used.
- A browser must put the player's token in the address of its calls to the hub (IKI-33-R2). So the server does not trace those calls one by one, and the Web App's log of HTTP requests is not collected (IKI-31): either would keep the token.
- For IKI-25-R11 the Web App refuses plain HTTP, and the server tells browsers to use HTTPS only.
- IKI-25-R9 was reworded on 2026-11-28 to allow introduction answers (IKI-57). Who is sent an answer, and when, is in IKI-57-R11 and IKI-57-R14. Answers are kept out of logs and telemetry as names and card text are (IKI-57-R16), and are cleaned on receipt to at most 120 characters (IKI-57-R6).
- Open question: confirm the data residency region for the store (IKI-31).
