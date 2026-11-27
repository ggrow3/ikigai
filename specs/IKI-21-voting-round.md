# IKI-21: Voting round — funniest and most accurate

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | multiplayer, game-design |
| Component | Web client (Vue), Game server |
| Depends on | IKI-20 |

## Summary

Each player's chosen cards are shown to the whole room in turn. Everyone casts one vote for the funniest card and one for the most accurate.

## User story

As a player, I want to reward the cards that made me laugh and the ones that nailed it, so that good writing is recognised as well as cards that happened to be chosen.

## Requirements (EARS)

- **IKI-21-R1** (Event-driven) When Voting starts, the server shall present the boards one at a time in seat order, skipping any board with no chosen cards.
- **IKI-21-R2** (State-driven) While a board is being voted on, every client shall show the subject's name, the subject's chosen cards with their circles and without authors, and the time remaining.
- **IKI-21-R3** (Ubiquitous) In the Standard variant each player, including the subject, shall have one "funniest" vote and one "most accurate" vote per board, and may give both to the same card.
- **IKI-21-R4** (Event-driven) When a player casts a vote, the server shall record it, replacing that player's earlier vote in the same category on the same board.
- **IKI-21-R5** (Unwanted behaviour) If a player votes for a card they wrote, then the server shall refuse with `OwnCardVote`.
- **IKI-21-R6** (State-driven) While a player wrote every card on the board, the client shall show "You wrote all of these" and the server shall not wait for that player's votes.
- **IKI-21-R7** (State-driven) While a board is being voted on, the client shall show how many players have finished voting and shall not show any tallies.
- **IKI-21-R8** (Event-driven) When every expected vote is in or the board's timer ends, the server shall move to the next board, or to Reveal after the last.
- **IKI-21-R9** (Unwanted behaviour) If a player votes for a card that is not on the current board, then the server shall refuse with `CardNotOnBoard`.

## Diagram

```mermaid
sequenceDiagram
  actor P as Player
  participant C as Vue client
  participant S as Game server
  loop Each board with chosen cards, in seat order
    S-->>C: VotingBoardShown with subject, cards, deadline
    P->>C: Picks funniest
    C->>S: CastVote funniest
    P->>C: Picks most accurate
    C->>S: CastVote accurate
    alt Card written by this voter
      S-->>C: OwnCardVote
    else Accepted
      S-->>C: ok
      S-->>C: VoteProgressChanged for the room
    end
    Note over S: Advance when all expected votes are in or the timer ends
  end
  S-->>C: PhaseChanged Reveal
```

## Acceptance criteria

- Given 4 players and a board with 6 chosen cards by 3 authors, then each of the 4 players can cast 2 votes, and no author can vote for their own card (IKI-21-R3, IKI-21-R5).
- Given a player changes their funniest vote, then only the latest vote counts (IKI-21-R4).
- Given voting is in progress, then no client shows vote counts per card (IKI-21-R7).
- Given a board whose chosen cards were all written by one player, then that player's device shows the stated message and the board advances without them (IKI-21-R6).
- Given a subject chose no cards, then their board is skipped (IKI-21-R1).
- Given all votes are in with 30 seconds left, then the next board is shown at once (IKI-21-R8).

## Notes and open questions

- Votes are revealed with authors at Reveal (IKI-23) and scored in IKI-22.
- Open question: should the subject's vote count double for "most accurate", since they know best?
