# IKI-11: Save, restore, export and import

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | solo, storage |
| Component | Web client (Vue), API |
| Depends on | IKI-32, IKI-33 |

## Summary

A solo game is saved to the NoSQL store under the player's anonymous identity after every action, restored on return, and can be exported to and imported from a file.

## User story

As a player, I want my game kept for me without signing up, so that I can come back to it later.

## Requirements (EARS)

- **IKI-11-R1** (Event-driven) When the game state changes, the client shall write it to a local cache at once and send it to the save API within 2 seconds, merging rapid changes into one request.
- **IKI-11-R2** (Ubiquitous) The API shall store one solo game document per anonymous player, replacing the previous one (IKI-32).
- **IKI-11-R3** (Event-driven) When the application loads with a known player identity, the client shall fetch the saved game and offer Continue (IKI-2).
- **IKI-11-R4** (Unwanted behaviour) If a save request fails, then the client shall keep the local cache, show an unobtrusive "not saved yet" indicator, and retry with increasing delays until it succeeds.
- **IKI-11-R5** (Unwanted behaviour) If the local cache is newer than the fetched game, then the client shall keep the local cache and save it to the API.
- **IKI-11-R6** (Ubiquitous) The client and the API shall each validate a game before accepting it: version 1; at most 200 deck items and 500 cards; card text cleaned and cut to 80 characters; unknown circles removed; cards with no text or no circle dropped; unknown sources set to `own`; deck position clamped to the deck; unknown phase set to `play`.
- **IKI-11-R7** (Event-driven) When the player chooses Export, the client shall download the game as `ikigai-cards.json`.
- **IKI-11-R8** (Event-driven) When the player imports a file under 2 MB that passes validation, the client shall replace the current game with it and save it.
- **IKI-11-R9** (Event-driven) When the player erases their game, the API shall delete the stored document.
- **IKI-11-R10** (Ubiquitous) The API shall expire solo game documents 180 days after their last save.

## Diagram

```mermaid
sequenceDiagram
  actor P as Player
  participant C as Vue client
  participant L as Local cache
  participant A as API
  participant D as NoSQL store
  P->>C: Keeps a card
  C->>L: Write state
  C->>A: PUT /api/games/solo with player token
  A->>A: Validate and clean
  alt Stored
    A->>D: Upsert game document
    A-->>C: 204
  else Request fails
    A--xC: Error or timeout
    C->>C: Show not saved yet, schedule retry
  end
  Note over P,D: Later visit
  C->>A: GET /api/games/solo
  A->>D: Read by player id
  A-->>C: Game or 404
  C->>P: Continue offered when a game exists
```

## Acceptance criteria

- Given five cards kept within one second, then at most one save request is sent and it contains all five (IKI-11-R1).
- Given a saved game, when the site is opened in the same browser a day later, then Continue is offered with the right card count (IKI-11-R3).
- Given the API is unreachable, when the player keeps cards and reloads, then the cards are still there and are sent once the API returns (IKI-11-R4, IKI-11-R5).
- Given an imported file with a 500-character card, a card with circle `bogus`, a card with no circles and position 9999, then the card is cut to 80 characters, the bogus circle is removed, the empty card is dropped and the position equals the deck length (IKI-11-R6).
- Given a request body that fails validation, then the API responds 400 and stores nothing (IKI-11-R6).
- Given "Play again" is confirmed, then a later GET returns 404 (IKI-11-R9).

## Notes and open questions

- The prototype saves to browser storage under the key `ikigai-game-v1`; the local cache keeps that key so prototype games carry over.
- The saved-game shape is the prototype's state object: `v`, `phase`, `mode`, `deck`, `pos`, `cards`, `history`, `friendQueue`, `pending`, `nextId`.
- IKI-54 to IKI-56 add to that shape, still as version 1: marks on deck items for duel, theme, rare and daily cards, a note that the second look has been used, the theme's name, and the ikigai sentence with whether the player edited it. A saved game without them is valid. An unknown theme is treated as none (IKI-55-R6) and the sentence is cleaned and cut to 300 characters (IKI-56-R10). The last result of IKI-56 and the day of the last answered card of the day are kept in the browser only and are not part of the saved game.
- A voyage (IKI-62) is saved in the same shape, still as version 1, with the mode `voyage` and one more part, `voyage`: its `stage`, its `island`, the place `at` among the cards, the cards `aboard` with their circles, and the card that came `back` while it waits for a decision. The dock is the `deck`. The cleaning keeps at most 13 cards aboard, cleans and cuts the text of each as a card's, keeps only known circles, and puts the island and the place within their limits. A game of the mode `voyage` with no `voyage` part is not a saved game (IKI-62-R32). A game of another mode keeps no `voyage` part.
- The checks of IKI-11-R6 are written once as cases in `shared/rule-cases.json`, and the client and the API are each tested against them.
- A game that is not a saved game at all is refused: wrong version, unknown mode, a deck or card list that is not a list or is over its limit, or a deck item that is neither a card nor a prompt. Everything else is cleaned as IKI-11-R6 says. A card whose id cannot be right is given the next free id.
- "Newer" in IKI-11-R5 means the browser has a change the API has not yet accepted. The client notes this in browser storage when it changes the game and clears the note when the save succeeds, so no clocks are compared.
- Export and Import are on the start screen (IKI-2).
- Open question: should a player be able to move their game to another device (for example with a transfer code)? Not in this ticket.
