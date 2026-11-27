# IKI-20: Building round — choose cards into your circles

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Highest |
| Story points | 5 |
| Labels | multiplayer, game-design |
| Component | Web client (Vue), Game server |
| Depends on | IKI-19, IKI-8 |

## Summary

Each player receives the cards written about them, without authors, and builds their own Ikigai by placing the cards they like most into their circles.

## User story

As a player, I want to pick the cards that ring true or make me smile and decide where they belong, so that my Ikigai is mine even though others wrote the cards.

## Requirements (EARS)

- **IKI-20-R1** (Event-driven) When Building starts, the server shall send each player the cards written about them in random order, without author information.
- **IKI-20-R2** (State-driven) While in Building, the client shall show the player's hand, each card with its suggested circle as a hint and four circle toggles, all off.
- **IKI-20-R3** (Event-driven) When the player sets one or more circles on a card, the server shall record the card as chosen with those circles; when the player clears all circles, the server shall record it as not chosen.
- **IKI-20-R4** (Ubiquitous) The server shall limit the number of chosen cards per player to the match's choice limit, by default half the hand rounded up, except where IKI-40-R20 sets it to the whole hand.
- **IKI-20-R5** (Unwanted behaviour) If a player tries to choose a card beyond the limit, then the server shall refuse with `ChoiceLimitReached` and the client shall say how many choices are in use.
- **IKI-20-R6** (State-driven) While in Building, the client shall show a live preview of the player's diagram (IKI-9) and the number of choices left.
- **IKI-20-R7** (Event-driven) When the player submits their board, the server shall lock it and notify the room that this player is done.
- **IKI-20-R8** (Event-driven) When Building ends, the server shall lock every board as it stands and compute each chosen card's region (IKI-8).
- **IKI-20-R9** (Unwanted behaviour) If a client tries to place a card that was written about another player, then the server shall refuse with `NotYourCard`.
- **IKI-20-R10** (State-driven) While a player's hand is empty, the client shall show "No cards were written about you this time" and the server shall treat that board as submitted.

## Diagram

```mermaid
sequenceDiagram
  actor P as Player
  participant C as Vue client
  participant S as Game server
  S-->>C: HandDealt, cards about this player, no authors
  loop Until submitted or timer ends
    P->>C: Toggles circles on a card
    C->>S: PlaceCard with circles
    alt Within the choice limit and own card
      S-->>C: ok
      C->>P: Diagram preview updates
    else Limit reached
      S-->>C: ChoiceLimitReached
      C->>P: Shows choices in use
    end
  end
  P->>C: Submit board
  C->>S: SubmitBoard
  S-->>C: ProgressChanged for the room
```

## Acceptance criteria

- Given a hand of 12 and the default limit, then the player can choose 6 cards and the seventh is refused (IKI-20-R4, IKI-20-R5).
- Given a chosen card, when all its circles are cleared, then it no longer counts toward the limit (IKI-20-R3).
- Given the hand as received, then no message to the player's device contains an author id (IKI-20-R1).
- Given a card placed in love, good, needs and paid, then the preview shows it in the Ikigai region (IKI-20-R6, IKI-8-R3).
- Given the timer ends before submission, then the cards chosen so far form the board (IKI-20-R8).
- Given a submitted board, then further `PlaceCard` requests are refused (IKI-20-R7).

## Notes and open questions

- Opposite-pair placements (`love+paid`, `good+needs`) are allowed and are shown under "Nearly there" at Reveal, as in the solo game.
- Open question: may a player add cards of their own here? See IKI-14.
