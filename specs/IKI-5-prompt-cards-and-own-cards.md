# IKI-5: Prompt cards and write-your-own cards

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | solo, prototyped |
| Component | Web client (Vue) |
| Depends on | IKI-4 |

## Summary

Some dealt cards ask a question whose answer becomes a card of the player's own. The player can also write a blank card at any time.

## User story

As a player, I want to add things from my own life, so that my diagram is about me and not only about a stock deck.

## Requirements (EARS)

- **IKI-5-R1** (State-driven) While a prompt card is on the table, the game shall show the question, the circle it belongs to, a text field, and the four toggles with the prompt's circle already on.
- **IKI-5-R2** (State-driven) While the text field is empty or no circle is selected, the game shall disable Keep and say which of the two is missing.
- **IKI-5-R3** (Event-driven) When the player keeps a prompt answer, the game shall store a card with the answer as its text and source `prompt`, and deal the next card.
- **IKI-5-R4** (Event-driven) When the player skips a prompt card, the game shall deal the next card without storing anything.
- **IKI-5-R5** (Event-driven) When the player chooses "Write your own card", the game shall show a blank card with a text field and all toggles off, without moving the deck position.
- **IKI-5-R6** (Event-driven) When the player keeps an own card, the game shall store it with source `own` and return to the deck card that was on the table.
- **IKI-5-R7** (Ubiquitous) The game shall limit card text to 80 characters, collapse repeated whitespace, and trim the ends.
- **IKI-5-R8** (Unwanted behaviour) If card text contains HTML or script markup, then the game shall display it as plain text and shall not interpret it.

## Diagram

```mermaid
sequenceDiagram
  actor P as Player
  participant G as Game
  participant S as Game store (IKI-11)
  G->>P: Prompt card with its circle pre-selected
  P->>G: Types an answer
  P->>G: Selects any further circles
  alt Keep
    P->>G: Keep card
    G->>G: Clean text, limit to 80 characters
    G->>S: Save card with source prompt
    G->>P: Next card
  else Skip
    P->>G: Skip
    G->>S: Save new position
    G->>P: Next card
  end
```

## Acceptance criteria

- Given a "What you love" prompt, then the love toggle is on and can be turned off (IKI-5-R1).
- Given an empty text field, then Keep is disabled and the hint reads "Write a few words to make this card." (IKI-5-R2).
- Given the answer "  growing   veg ", when kept, then the stored text is "growing veg" (IKI-5-R7).
- Given card 7 is on the table, when an own card is written and kept, then card 7 is on the table again and the kept count is one higher (IKI-5-R5, IKI-5-R6).
- Given the text `<img src=x onerror=alert(1)>`, when kept and shown in results, then the literal text is displayed and no image element exists (IKI-5-R8).

## Notes and open questions

- Cancel on an own card returns to the deck card and stores nothing.
- Out of scope: editing a card after it is kept (use Undo, IKI-6).
