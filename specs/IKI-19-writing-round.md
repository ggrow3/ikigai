# IKI-19: Writing round — cards for the other players

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Highest |
| Story points | 8 |
| Labels | multiplayer, game-design |
| Component | Web client (Vue), Game server |
| Depends on | IKI-14, IKI-16, IKI-18 |

## Summary

Every player writes short Ikigai cards about each of the other players. The number of cards depends on how many are playing, so that everyone receives a similar hand.

## User story

As a player, I want to write what I think my friends love, are good at, could be paid for and bring to the world, so that they can build their Ikigai from how others see them.

## Requirements (EARS)

- **IKI-19-R1** (Event-driven) When the match starts, the server shall create writing slots so that each author has the number of slots per other player given in the allocation table.
- **IKI-19-R2** (Ubiquitous) The server shall give each slot one circle, chosen as circle number (author seat + subject seat + slot index) modulo 4 in the order love, good, needs, paid, so that every subject receives a near-even spread of circles.
- **IKI-19-R3** (State-driven) While in Writing, each client shall show its author's slots grouped by subject, each with the subject's name, the circle, a matching question, and a text field.
- **IKI-19-R4** (Event-driven) When an author stops typing in a slot for one second or leaves the field, the client shall send the text and the server shall store it against the slot.
- **IKI-19-R5** (Ubiquitous) The server shall apply the solo card text rules to slot text: at most 80 characters, whitespace collapsed, ends trimmed (IKI-5-R7).
- **IKI-19-R6** (State-driven) While in Writing, every client shall show the time remaining and each player's progress as slots filled out of slots assigned, without showing any text.
- **IKI-19-R7** (Event-driven) When an author marks themselves ready, the server shall record it and notify the room; the author may still edit until the phase ends.
- **IKI-19-R8** (Event-driven) When Writing ends, the server shall turn every slot with text into a match card with a hidden author, the slot's subject and the slot's circle as its suggested circle, and shall discard empty slots.
- **IKI-19-R9** (Unwanted behaviour) If a client tries to save a slot that belongs to another author, then the server shall refuse with `NotYourSlot`.
- **IKI-19-R10** (Unwanted behaviour) If Writing ends and a subject has received no cards, then the server shall still deal that subject an empty hand and continue.

### Allocation

| Players | Slots per other player | Cards each author writes | Cards each subject can receive |
|---|---|---|---|
| 3 | 6 | 12 | 12 |
| 4 | 4 | 12 | 12 |
| 5 | 3 | 12 | 12 |
| 6 | 3 | 15 | 15 |
| 7 | 2 | 12 | 12 |
| 8 | 2 | 14 | 14 |

### Question shown per circle

| Circle | Question, with the subject's name |
|---|---|
| love | What does NAME love doing? |
| good | What is NAME really good at? |
| needs | What does the world need from NAME? |
| paid | What could NAME be paid for? |

## Diagram

```mermaid
sequenceDiagram
  actor A as Author
  participant C as Vue client
  participant S as Game server
  participant O as Other clients
  S-->>C: PhaseChanged Writing with deadline
  S-->>C: SlotsAssigned, private to this author
  loop Each slot
    A->>C: Types a card about a subject
    C->>S: SaveSlot
    S->>S: Check owner, clean text
    S-->>O: ProgressChanged, counts only
  end
  A->>C: Ready
  C->>S: SetReady
  S-->>O: ProgressChanged
  alt All ready or timer ends
    S->>S: Slots with text become match cards
    S-->>C: PhaseChanged Building
  end
```

## Acceptance criteria

- Given 4 players, then each author has 12 slots, 4 for each other player, and each subject can receive 12 cards (IKI-19-R1).
- Given 4 players and a full set of slots, then each subject's 12 incoming slots contain exactly 3 of each circle (IKI-19-R2).
- Given an author typing, then another player's device shows that author's count rising and never the text (IKI-19-R6, IKI-15-R6).
- Given an author marked ready, when they edit a slot before the deadline, then the edit is stored (IKI-19-R7).
- Given the timer ends with 9 of an author's 12 slots filled, then 9 cards are created from that author (IKI-19-R8).
- Given a forged `SaveSlot` with another author's slot id, then it is refused and the slot is unchanged (IKI-19-R9).

## Notes and open questions

- This is the online form of the solo friend round (IKI-7).
- With 6 or 8 players the hand is larger than 12; this keeps slots per subject a whole number.
- The table above is the standard game. Allocation for 2 players and for 9 to 16 is in IKI-40.
- Where Introductions is on, each subject's answers are shown above that subject's slots (IKI-57-R12). The slots, their circles and their questions are as IKI-19-R3 says.
- Where an author has more than 4 slots about one subject, as in Duo and with 3 players, a circle comes round again and its question is shown a second time with the same words. Where Anti-ikigai is on, the last half of the slots ask the anti questions instead (IKI-60-R3, IKI-60-R4).
- Open question: should authors be allowed to write a free-choice circle, not only the assigned one?
