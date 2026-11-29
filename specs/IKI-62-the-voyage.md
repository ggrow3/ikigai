# IKI-62: The voyage — four islands, one question at a time

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 8 |
| Labels | solo, client, server |
| Component | Web client (Vue), Game server (.NET) |
| Depends on | IKI-2, IKI-3, IKI-8, IKI-9, IKI-11, IKI-34, IKI-54 |

## Summary

Solo Discovery becomes a voyage. The player takes a dozen cards aboard and visits four islands. Each island asks one question about each card. The player never sees which circles a card is already in, so the overlaps at the end are found, not chosen. The game then says what it noticed. Quick and Full stay, as "Classic sort".

## User story

As a player on my own, I want to answer one small question at a time and be shown at the end what my answers add up to, so that the game tells me something I did not already know I had said.

## Requirements (EARS)

### Starting

- **IKI-62-R1** (Ubiquitous) The start screen shall offer the voyage as its main button, named "Set sail", and shall offer the Quick and the Full game under the heading "Classic sort".
- **IKI-62-R2** (Event-driven) When the player chooses "Set sail", the game shall discard any saved game and lay 20 deck cards, drawn at random without repeats, face up on the dock.
- **IKI-62-R3** (State-driven) While a saved voyage has not arrived, the start screen shall name its Continue button "Continue your voyage" and state how many cards are aboard.

### The dock

- **IKI-62-R4** (State-driven) While the voyage is at the dock, the game shall let the player take a card of the dock aboard and put a card that is aboard back ashore.
- **IKI-62-R5** (State-driven) While the voyage is at the dock, the game shall let the player write a card of their own of 1 to 80 characters, which is aboard at once.
- **IKI-62-R6** (Event-driven) When the player chooses "Show me a question" at the dock, the game shall show one of the 16 prompts (IKI-3-R1), chosen at random, as an idea for a card of their own.
- **IKI-62-R7** (Unwanted behaviour) If the player takes or writes a card while 12 cards are aboard, then the game shall refuse it and leave the cards aboard as they are.
- **IKI-62-R8** (Unwanted behaviour) If the player chooses "Cast off" while fewer than 6 cards are aboard, then the game shall stay at the dock.
- **IKI-62-R9** (Event-driven) When the player casts off with 6 to 12 cards aboard, the game shall shuffle the cards aboard and show the first island.

### The islands

- **IKI-62-R10** (Ubiquitous) The voyage shall visit four islands, one for each circle, in the order what you love, what you are good at, what the world needs, what you can be paid for.
- **IKI-62-R11** (State-driven) While an island is being visited, the game shall show the island's circle, its one question, and one card aboard at a time.
- **IKI-62-R12** (Event-driven) When the player says that the card goes in, by dragging it into the circle, by the "In" button or by the Enter key, the game shall put the card in the island's circle and show the next card.
- **IKI-62-R13** (Event-driven) When the player says that the card does not go in, by the "Not this one" button or by the Backspace key, the game shall leave the card out of the island's circle and show the next card.
- **IKI-62-R14** (State-driven) While an island is being visited, the game shall show nothing of the circles a card went into at an earlier island.
- **IKI-62-R15** (Event-driven) When the player chooses "Undo" at an island, the game shall take back the most recent decision made at that island and show that card again.
- **IKI-62-R16** (Event-driven) When the last card aboard has been decided at an island, the game shall say how many cards went into the circle and one thing it noticed, and shall offer to sail on.
- **IKI-62-R17** (Event-driven) When the player sails on from an island, the game shall shuffle the cards aboard, so that they come in another order at the next island.

### The card that comes back

- **IKI-62-R18** (Event-driven) When the player sails on from the third island, the game shall bring back one card that was left on the dock, chosen at random, and ask whether to take it aboard.
- **IKI-62-R19** (Event-driven) When the player takes the card that came back aboard, the game shall ask the questions of the three islands already visited about it at once, and shall then show the fourth island with that card among the others.
- **IKI-62-R20** (Event-driven) When the player lets the card that came back go, the game shall leave it on the dock and show the fourth island.

### Arrival

- **IKI-62-R21** (Event-driven) When the player sails on from the fourth island, the game shall make each card aboard that is in at least one circle a kept card of the solo game, with its circles and its region (IKI-8).
- **IKI-62-R22** (Event-driven) When the voyage arrives, the game shall show the diagram with the number of cards in each region, the logbook, and the cards left on the dock.
- **IKI-62-R23** (Event-driven) When the player leaves the arrival, the game shall show the results (IKI-9, IKI-10), after the final cut where more than 3 cards are in all four circles (IKI-54-R10).

### What the game notices

- **IKI-62-R24** (Ubiquitous) Every remark of the game shall be a fact worked out from the player's own decisions and from the threads of the deck cards, and shall give no verdict on the player.
- **IKI-62-R25** (Ubiquitous) Each deck card shall have one of eight threads, and the game shall never show a thread as a label on a card.
- **IKI-62-R26** (Ubiquitous) The remark after an island shall state how many of the cards aboard went into its circle, and then the thread that 3 or more of them share, or else the first card that went in.
- **IKI-62-R27** (Ubiquitous) The logbook shall hold at most four remarks, taken in this order from those that apply: the cards in all four circles, or else the card that missed only one circle; two circles that share no card; a circle whose every card is also in another circle; the thread that 3 or more cards aboard share; the cards that went into no circle; the fullest and the emptiest circle.
- **IKI-62-R28** (State-driven) While 2 or more cards left on the dock share a thread and no card of that thread is aboard, the logbook shall say that every card of that thread was left on the dock.

### Saving, and what a voyage leaves out

- **IKI-62-R29** (Event-driven) When the player makes a decision in a voyage, the game shall save the game (IKI-11), so that a reload returns to the same card.
- **IKI-62-R30** (Ubiquitous) A saved game shall carry a voyage as the mode "voyage", with the dock as its deck and with the stage, the island, the place among the cards and the cards aboard with their circles.
- **IKI-62-R31** (Ubiquitous) The client and the server shall clean a saved voyage by the same rules, held to the same cases (IKI-11-R6).
- **IKI-62-R32** (Unwanted behaviour) If a saved game has the mode "voyage" and holds no voyage, then the client and the server shall refuse it as not a saved game.
- **IKI-62-R33** (Ubiquitous) A voyage shall have no duel, no second look (IKI-54) and no friend round (IKI-7).

### On a small screen

- **IKI-62-R34** (State-driven) While the viewport is 520 pixels wide or less, the game shall show an island scrolled to its heading and shall keep the "In" and "Not this one" buttons at the foot of the screen.

## The islands

| Island | Circle | Question |
|---|---|---|
| 1 | What you love | Would you happily spend a free day on this? |
| 2 | What you are good at | Would a friend ask you for help with this? |
| 3 | What the world needs | Does the world need more of this? |
| 4 | What you can be paid for | Could this earn you money, now or with practice? |

## The threads

A thread is what several deck cards have in common. Each of the 45 deck cards (IKI-3-R1) has one.

| Thread, as a remark says it | Deck cards |
|---|---|
| making and mending | 6 |
| caring for people | 5 |
| teaching and coaching | 3 |
| leading and persuading | 6 |
| thinking things through | 6 |
| telling and showing | 7 |
| the outdoors and living things | 5 |
| organising and bringing people together | 7 |

## Diagram

```mermaid
stateDiagram-v2
  [*] --> Dock: Set sail
  Dock --> Dock: take aboard, put ashore, write a card
  Dock --> Island1: Cast off (6 to 12 aboard)
  Island1 --> Island2: Sail on
  Island2 --> Island3: Sail on
  Island3 --> CameBack: Sail on
  CameBack --> Island4: Take it aboard (three questions at once)
  CameBack --> Island4: Let it go
  Island4 --> Arrival: Sail on
  Arrival --> FinalCut: more than 3 cards in all four circles
  Arrival --> Results: 3 or fewer
  FinalCut --> Results
  state "The dock: 20 cards" as Dock
  state "Island 1: what you love" as Island1
  state "Island 2: what you are good at" as Island2
  state "Island 3: what the world needs" as Island3
  state "The card that came back" as CameBack
  state "Island 4: what you can be paid for" as Island4
  state "Arrival: the diagram and the logbook" as Arrival
  state "The final cut (IKI-54)" as FinalCut
  state "The results (IKI-9, IKI-10)" as Results
```

## Acceptance criteria

- Given no saved game, when the start screen opens, then "Set sail" is the focused main button, and "Quick game" and "Full game" are under "Classic sort" (IKI-62-R1).
- Given "Set sail" is chosen, then the dock shows 20 different deck cards and none is aboard (IKI-62-R2).
- Given a voyage at the second island with 9 cards aboard, when the start screen opens, then it shows "Continue your voyage (9 cards aboard)" (IKI-62-R3).
- Given the dock, when a card is pressed, then it is aboard; when it is pressed again, then it is ashore (IKI-62-R4).
- Given the dock, when "Restoring old bikes" is written and added, then it is aboard as the player's own card (IKI-62-R5).
- Given the dock, when "Show me a question" is chosen, then one of the 16 prompts is shown above the field for the player's own card (IKI-62-R6).
- Given 12 cards aboard, when another card is pressed, then it is not taken and the screen says that the ship is full (IKI-62-R7).
- Given 5 cards aboard, then "Cast off" cannot be chosen and the screen says how many more are needed; with 6 it can (IKI-62-R8, IKI-62-R9).
- Given the first island, then the screen shows "What you love", the question "Would you happily spend a free day on this?" and one card (IKI-62-R10, IKI-62-R11).
- Given a card at an island, when "In" is chosen or Enter is pressed, then the count of the circle goes up by one and the next card is shown; when "Not this one" is chosen or Backspace is pressed, then the count stays and the next card is shown (IKI-62-R12, IKI-62-R13).
- Given the second island and a card that went into the first circle, then nothing on the screen says so (IKI-62-R14).
- Given two decisions at an island, when "Undo" is chosen, then the second card is shown again and its decision is gone; "Undo" cannot be chosen before the first decision at an island (IKI-62-R15).
- Given 12 cards aboard of which 9 went in, when the last is decided, then the screen says "9 of your 12 cards went in." and offers "Sail on" (IKI-62-R16, IKI-62-R26).
- Given the third island is finished, when "Sail on" is chosen, then one card that was left on the dock is shown with "Take it aboard" and "Let it go" (IKI-62-R18).
- Given the card that came back, when it is taken aboard with "What you love" switched on, then it is in that circle and it is one of the cards of the fourth island (IKI-62-R19); when it is let go, then it is listed with the cards left on the dock (IKI-62-R20).
- Given the fourth island is finished, when "See where they meet" is chosen, then each card that is in a circle is a kept card, and a card that went into no circle is not (IKI-62-R21).
- Given the arrival, then the diagram, the logbook and the cards left on the dock are shown; "Explore my ikigai" opens the results, or the final cut when 4 or more cards are in all four circles (IKI-62-R22, IKI-62-R23).
- Given 2 cards in all four circles, then the first remark of the logbook says so; given none and a card in three circles, then it names that card and the circle it missed (IKI-62-R27).
- Given the cards in "What you love" and the cards in "What you can be paid for" share no card, and each circle holds 2 or more, then the logbook says "Nothing you love is something you can be paid for." (IKI-62-R24, IKI-62-R27).
- Given six remarks apply, then the logbook holds the first four (IKI-62-R27).
- Given the dock held 3 cards about leading and persuading and all 3 were left, then the logbook says "You left every card about leading and persuading on the dock." (IKI-62-R28).
- Given every deck card, then it has one thread, and the counts are those of the table above (IKI-62-R25).
- Given a voyage at the third card of the second island, when the page is loaded again and "Continue your voyage" is chosen, then the same card is shown (IKI-62-R29, IKI-62-R30).
- Given the shared cases of a saved voyage, then the client and the server clean each one to the same result (IKI-62-R31); a saved game of the mode "voyage" with no voyage is refused by both (IKI-62-R32).
- Given a voyage, then no duel, second look or friend round is offered (IKI-62-R33).
- Given a viewport 375 pixels wide and 620 high, when an island is shown, then its heading is at the top of the screen and the card is in view above the two buttons (IKI-62-R34).

## Notes and open questions

- Asked for on 2026-11-28: "Right now it feels just like a questionare... Make it an interesting voyage of self discovery." Patience (IKI-58) and Sweep (IKI-59) put a puzzle on top of the same move, a card and four switches, and were not fun. The voyage changes the move itself.
- This is delivery slice 15 of IKI-51, with the motion of IKI-63.
- The plan called a thread a theme. IKI-34 already uses Theme for the pools of IKI-55, so the hidden tag of a deck card is called a thread. No screen uses either word: a remark says "3 of the 9 are about making and mending."
- The numbers of a voyage are the solo game's own: 20 cards on the dock, 6 to 12 aboard, four islands, at most four remarks in the logbook. They are not in a rule set (IKI-50), which holds the numbers of a match.
- A card the player wrote has no thread. It counts in every remark but those about threads.
- The card that comes back makes 13 cards aboard at most.
- IKI-62-R34 was added on 2026-11-28, when the first build was seen at the size of a phone. The menu took the top of the screen, so the two buttons were below its edge, or covered the card on a short screen. Each island is also a screen of its own, so that it arrives as one (IKI-63-R1) and its heading takes the focus (IKI-12-R3).
- A card aboard that went into no circle is not a kept card, because a kept card is in at least one circle (IKI-34). The logbook still names it.
- The final cut (IKI-54-R10) comes after the arrival. The logbook says what happened on the voyage, so it does not change when the final cut takes a circle from a card.
- "Save to my solo game" (IKI-23-R6) adds a friend's cards to a voyage as it does to any solo game. They are among the kept cards at the results.
- Classic sort is the solo game as it was: Quick and Full (IKI-2-R2), with prompts, duels, the second look and the friend round.
- Not in this ticket: how long the player took over a card, cards that turn up on the way, and choosing the order of the islands. Each only if the voyage is worth building on.
- Open question: should a voyage offer the friend round at the dock, so that a friend can put cards aboard?
