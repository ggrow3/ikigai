# IKI-7: Friend round (pass-and-play)

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | solo, prototyped, friend |
| Component | Web client (Vue) |
| Depends on | IKI-4, IKI-5 |

## Summary

On the same device, a friend answers a few questions about the player. The player then reviews each answer and decides whether to keep it.

## User story

As a player, I want an outside view of what I am good at and what I bring to others, so that my diagram includes things I would not say about myself.

## Requirements (EARS)

- **IKI-7-R1** (Event-driven) When the player chooses "Friend round", the game shall pick 5 of the 6 friend prompts at random and show a handover screen with Start and Cancel.
- **IKI-7-R2** (State-driven) While the friend is answering, the game shall show one question at a time, the number of questions left, and shall not show the player's kept cards.
- **IKI-7-R3** (Event-driven) When the friend adds an answer, the game shall hold it as a pending card with the question's circle and the question text.
- **IKI-7-R4** (Event-driven) When the friend skips a question or chooses "Finish and hand back", the game shall store nothing for that question.
- **IKI-7-R5** (Event-driven) When the friend's turn ends with at least one pending card, the game shall show a hand-back screen stating how many cards were written.
- **IKI-7-R6** (Unwanted behaviour) If the friend's turn ends with no pending cards, then the game shall return directly to play.
- **IKI-7-R7** (State-driven) While the player is reviewing, the game shall show each pending card with the question that produced it and the question's circle pre-selected.
- **IKI-7-R8** (Event-driven) When the player keeps a reviewed card, the game shall store it with source `friend` and the circles the player selected.
- **IKI-7-R9** (Event-driven) When the last pending card is kept or discarded, the game shall return to the card that was on the table.

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Play
  Play --> Handover: Friend round
  Handover --> Play: Cancel
  Handover --> FriendAnswers: I am the friend, start
  FriendAnswers --> FriendAnswers: add answer or skip
  FriendAnswers --> Handback: turn ends with answers
  FriendAnswers --> Play: turn ends with no answers
  Handback --> Review: Review their cards
  Review --> Review: keep or discard a card
  Review --> Play: no cards left to review
```

## Acceptance criteria

- Given play is in progress, when Friend round is started, then exactly 5 questions are queued (IKI-7-R1).
- Given the friend answers 2 questions and skips 1, when they hand back, then the screen reads "Your friend wrote 2 cards about you." (IKI-7-R3, IKI-7-R5).
- Given the friend skips everything, then play resumes with no hand-back screen (IKI-7-R6).
- Given a pending card from "What do you go to them for help with?", then the review card shows that question and has "What you are good at" selected (IKI-7-R7).
- Given the player keeps a reviewed card, then it appears in results with the tag "friend" (IKI-7-R8).
- Given the page is reloaded during any friend-round screen, then the same screen and pending cards are restored (IKI-11).

## Notes and open questions

- The friend round can be run more than once per game.
- The online equivalent is the writing round in IKI-19.
