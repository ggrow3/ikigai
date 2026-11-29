# IKI-60: Anti-ikigai — cards for what a player hates, is bad at, is not needed for and would not be paid for

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Medium |
| Story points | 8 |
| Labels | multiplayer, game-design |
| Component | Web client (Vue), Game server |
| Depends on | IKI-14, IKI-16, IKI-19, IKI-20, IKI-21, IKI-22, IKI-23 |

## Summary

Where the host turns on Anti-ikigai, half of the cards an author writes about a player are anti cards. An anti card answers the opposite question for its circle: what the player hates doing, is hopeless at, the world does not need from them, or nobody would pay them for. Each player then builds two diagrams from the cards about them: their ikigai and their anti-ikigai.

## User story

As a group of friends, we want to tease each other with what each of us should never do, so that the game is funnier and the ikigai stands out against its opposite.

## Requirements (EARS)

Turning it on:

- **IKI-60-R1** (Ubiquitous) The match settings shall include "Anti-ikigai", which is on or off and starts off.
- **IKI-60-R2** (State-driven) While in the Lobby with Anti-ikigai on, every client shall show the words "Anti-ikigai cards tease. Play it with people who will laugh."

Writing:

- **IKI-60-R3** (Event-driven) When a match starts with Anti-ikigai on, the server shall make the last half, rounded down, of the slots each author has about each subject anti slots.
- **IKI-60-R4** (State-driven) While in Writing, each client shall show an anti slot with the anti name of its circle and the anti question of its circle from the table below, and shall mark it "Anti" in words as well as colour.
- **IKI-60-R5** (Event-driven) When Writing ends, the server shall turn every anti slot with text into an anti card, which keeps its mark for the rest of the match.

Building:

- **IKI-60-R6** (State-driven) While in Building with Anti-ikigai on, each client shall show the anti cards of its player's hand apart from the other cards, under the heading "Your anti-ikigai".
- **IKI-60-R7** (Event-driven) When a subject places an anti card in circles, the server shall keep those circles as its anti circles, and the card shall belong to the subject's anti board.
- **IKI-60-R8** (Ubiquitous) The server shall count anti cards in a subject's hand and in their choice limit as it counts any other card (IKI-20-R4).

Voting and scoring:

- **IKI-60-R9** (State-driven) While a board is voted on, the client shall show the anti cards the subject chose on that board, each marked "Anti", and a vote for one shall count as a vote for any other card (IKI-21).
- **IKI-60-R10** (Ubiquitous) The server shall score an anti card as it scores any other card: for each circle it was placed in and for each vote it was given (IKI-22).

Reveal:

- **IKI-60-R11** (Event-driven) When a board is revealed in a match with Anti-ikigai on, the client shall show the subject's ikigai diagram and, beside it, their anti-ikigai diagram, with the anti names of the circles and of the regions.
- **IKI-60-R12** (Ubiquitous) The client shall name the region of all four anti circles "Anti-ikigai", and the four named overlaps "Anti-passion", "Anti-mission", "Anti-profession" and "Anti-vocation".
- **IKI-60-R13** (Event-driven) When a player saves their board to their solo game from the Scores screen, the client shall leave the anti cards out (IKI-23-R6).

Without it:

- **IKI-60-R14** (State-driven) While Anti-ikigai is off, the server shall make no anti slot, and a match shall be played as the other tickets describe.

### Anti circles and questions

| Circle | Anti name | Anti question, with the subject's name |
|---|---|---|
| love | What you hate | What does NAME hate doing? |
| good | What you are bad at | What is NAME hopeless at? |
| needs | What the world does not need | What does the world not need from NAME? |
| paid | What nobody would pay you for | What would nobody pay NAME for? |

### Anti slots for each number of players

| Variant | Slots about each subject | Of which anti |
|---|---|---|
| Duo, 2 players | 8 | 4 |
| Standard, 3 players | 6 | 3 |
| Standard, 4 players | 4 | 2 |
| Standard, 5 or 6 players | 3 | 1 |
| Standard, 7 or 8 players | 2 | 1 |
| Large group, 9 to 16 players | 3 | 1 |

## Diagram

```mermaid
flowchart TD
  A([Host turns Anti-ikigai on]) --> B["Match starts: the last half of each author's slots about a subject are anti slots"]
  B --> C["Writing: an anti slot asks the opposite question for its circle"]
  C --> D["Writing ends: anti slots with text become anti cards"]
  D --> E["Building: the subject places cards in circles, and anti cards in anti circles"]
  E --> F["Voting: both kinds are on the board, anti cards marked"]
  F --> G["Scoring: an anti card scores as any other card"]
  G --> H["Reveal: the ikigai diagram and the anti-ikigai diagram, side by side"]
```

## Acceptance criteria

- Given a new room, then Anti-ikigai is off, and a match started in it has no anti slot (IKI-60-R1, IKI-60-R14).
- Given the host turns Anti-ikigai on, then every player's lobby shows the words of IKI-60-R2 (IKI-60-R2).
- Given 2 players with Anti-ikigai on, then each author has 8 slots about the other, the last 4 are anti slots, and those 4 are one for each circle (IKI-60-R3, IKI-19-R2).
- Given 4 players with Anti-ikigai on, then each author has 4 slots about each other player, of which the last 2 are anti slots; given 5 players, 3 slots of which the last 1 (IKI-60-R3).
- Given an anti slot for the love circle about Steve, then it reads "What you hate", asks "What does Steve hate doing?", and carries the word "Anti" (IKI-60-R4).
- Given an author wrote 3 of their 4 anti slots, when Writing ends, then 3 anti cards are made and each is marked anti in every message that carries it (IKI-60-R5).
- Given a hand of 4 cards and 4 anti cards and a choice limit of half, then the player may choose 4 cards in all, of either kind (IKI-60-R6, IKI-60-R8).
- Given an anti card placed in love and good, then the subject's anti board holds it under Anti-passion, and their other board does not hold it (IKI-60-R7, IKI-60-R12).
- Given a board with 2 cards and 2 anti cards, when a player votes an anti card funniest, then the vote is counted and its author scores for it (IKI-60-R9, IKI-60-R10).
- Given an anti card placed in all four circles with one vote, then its author scores 4 points for the circles and 2 for the vote, as for any card (IKI-60-R10).
- Given a board is revealed, then two diagrams are shown, and the anti one names its centre "Anti-ikigai" (IKI-60-R11, IKI-60-R12).
- Given a board of 3 cards and 2 anti cards, when it is saved to the solo game, then 3 cards are added (IKI-60-R13).

## Notes and open questions

- Asked for on 2026-11-28, after a Duo match showed each question twice. In Duo an author writes 8 cards about the other player, two for each circle (IKI-40), and the second question for a circle has the same words as the first. With Anti-ikigai on, the second four are the anti questions, so nothing repeats. With it off they still repeat. Open question: with it off, should the second question of a circle be worded differently, for example "What else is NAME really good at?"
- Anti cards are about another person and are meant to tease. That is why the setting starts off and the lobby says what it is (IKI-60-R2). The host can still remove a card during Voting and Reveal (IKI-25-R8). Open question: should anti cards be refused where Introductions are on, since those players do not know each other (IKI-57)?
- The anti circles are the same four circles with other names. A card's mark, not its circles, says which diagram it belongs to, so `PlaceCard` and the region model (IKI-8) do not change.
- "The last half, rounded down" is written in IKI-60-R3 and is not among the dynamic values of IKI-50. The circle of a slot is still worked out as IKI-19-R2 says, so with 8 slots the anti slots are one for each circle. With fewer slots a subject gets anti cards for some of the circles from each author, and the circles differ from author to author.
- The contract of IKI-16 gains the setting `antiIkigai` and the mark `anti` on a slot and on a card.
- New terms in the ubiquitous language (IKI-34): Anti card, Anti slot, Anti circle, Anti board, Anti-ikigai.
- An anti card scores exactly as another card does, so the leaderboard needs no new column. Open question: should there be a third vote, "most savage", for anti cards only?
- The solo game has no anti-ikigai. Open question: is a solo anti-ikigai wanted, sorting a deck of things to avoid?
- The printed edition (IKI-35) is not changed.
- This is delivery slice 13 of IKI-51.
- Built on 2026-11-28. Choices made where this ticket leaves room:
  - Anti-ikigai is a setting like any other. A room that never turns it on plays exactly as before, and its messages carry no mark.
  - The server marks slots and cards with `anti`; a card's mark comes from its slot and never changes. The client decides nothing: it splits a hand and a board by the mark it is sent.
  - In Building the anti cards are listed under "Your anti-ikigai", their toggles carry the anti names of the circles, and a second diagram shows the anti cards chosen so far.
  - The anti diagram is the same four circles in the same colours, with the anti names drawn in them. Its centre label is drawn at the ordinary label size, since "Anti-ikigai" is too wide for the large one.
  - A region of three circles or of two opposite circles has no anti name of its own in IKI-60-R12. It is called "Anti:" and the region's name, for example "Anti: Loved, skilled and needed".
  - Demo mode plays it too: the simulated players write sample anti cards.
