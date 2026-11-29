# IKI-63: Motion between screens

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | Medium |
| Story points | 3 |
| Labels | client, design |
| Component | Web client (Vue) |
| Depends on | IKI-12, IKI-53, IKI-62 |

## Summary

A screen arrives with a short rise and fade. On the voyage a card moves into the circle or away, and the diagram comes together where it is first shown. Every move is short, shows a change of state, takes its time from a token, and is off for a user who asked for reduced motion.

## User story

As a player, I want to see where a card went and when a new screen has come, so that the game feels alive without making me wait.

## Requirements (EARS)

- **IKI-63-R1** (Event-driven) When a screen is shown, the client shall let it arrive with a rise and a fade that last no longer than the token `motion.slow`.
- **IKI-63-R2** (Ubiquitous) The client shall hold no screen back while another leaves, so that focus moves to the new heading at once (IKI-12-R3).
- **IKI-63-R3** (Event-driven) When a card is decided at an island (IKI-62-R12, IKI-62-R13), the client shall show the card moving into the circle or away from it while the next card is dealt.
- **IKI-63-R4** (Event-driven) When the number of cards in the circle of an island changes, the client shall show the new number arriving with a short move.
- **IKI-63-R5** (Event-driven) When the diagram is shown, the client shall show its four circles coming together and then the counts of its regions in turn, the centre last.
- **IKI-63-R6** (Ubiquitous) Each move shall last no longer than 300 milliseconds (IKI-53-R12), and a sequence of moves shall last no longer than 1.5 seconds from its start to its end.
- **IKI-63-R7** (Ubiquitous) The client shall take the duration and the delay of every move from the motion tokens (IKI-53-R2).
- **IKI-63-R8** (State-driven) While the user has asked for reduced motion, the client shall show every change at once, with no move (IKI-12-R6).
- **IKI-63-R9** (Ubiquitous) The client shall wait for no move before it takes the player's next action.
- **IKI-63-R10** (Optional feature) Where a card can be dragged, the client shall offer a button and a key that do the same (IKI-12-R1).

## The moves

| Move | Where | Lasts |
|---|---|---|
| A screen arrives: a rise and a fade | Every screen | `motion.slow` |
| A card is dealt | The table, the island (already there since IKI-4) | `motion.slow` |
| A card goes into the circle, or away | The island | `motion.slow` |
| The number in the circle arrives | The island | `motion.fast` |
| The circles come together, then the counts in five steps | The diagram: arrival, solo results, reveal | 5 times `motion.slow`, which is 1.5 seconds |

## Diagram

```mermaid
sequenceDiagram
  participant P as Player
  participant S as Screen
  participant G as Game
  P->>S: "In" (button, key or drag)
  S->>G: the card goes in
  G-->>S: the next card, at once
  par at the same time
    S-->>P: the old card moves into the circle (300 ms)
  and
    S-->>P: the next card is dealt (300 ms)
  and
    S-->>P: the number in the circle arrives (150 ms)
  end
  Note over P,S: The player can decide the next card without waiting.
```

## Acceptance criteria

- Given a screen is shown, then it rises and fades in for 300 milliseconds, and the focus is on its heading at once (IKI-63-R1, IKI-63-R2).
- Given the stylesheet shared by every screen, then the arriving of a screen takes its time from `motion.slow` (IKI-63-R1, IKI-63-R7).
- Given a card at an island, when "In" is chosen, then the next card is on the screen at once and a second decision made straight away is taken (IKI-63-R3, IKI-63-R9).
- Given the diagram, then its last step starts after 4 times `motion.slow` and lasts `motion.slow`, so the whole sequence takes 1.5 seconds (IKI-63-R5, IKI-63-R6).
- Given the build, then a duration that is not a token in any style fails it (IKI-63-R7, IKI-53-R3).
- Given reduced motion is set, then the stylesheet shared by every screen turns off every animation and transition (IKI-63-R8).
- Given a card at an island, then "In", "Not this one", Enter and Backspace do everything dragging does (IKI-63-R10).

## Notes and open questions

- Asked for on 2026-11-28: "would animations between screen".
- This is delivery slice 15 of IKI-51, with the voyage of IKI-62.
- IKI-53-R12 limits one move to 300 milliseconds. A sequence is several such moves, one starting as another ends. IKI-63-R6 limits the whole sequence.
- Only what arrives is animated. A leaving screen is gone at once. A leaving animation would hold the new heading back, and the focus with it (IKI-12-R3).
- The one thing that is animated as it leaves is the card at an island. It is a picture of the card that has gone: the next card is already on the screen and can be decided.
- Reduced motion cannot be checked by a test in the browser's place. It is one rule in the shared stylesheet, and a test reads that rule.
- Out of scope: sound, and motion that loops (IKI-53).
