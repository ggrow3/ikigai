# IKI-22: Scoring and leaderboard

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | multiplayer, game-design, domain |
| Component | Game server |
| Depends on | IKI-20, IKI-21 |

## Summary

Authors earn points when their cards are chosen and when their cards are voted for. The players with the most points win.

## User story

As a player, I want a fair, simple score, so that I can see whose cards landed best.

## Requirements (EARS)

- **IKI-22-R1** (Ubiquitous) The server shall award a card's author 1 point for each circle the subject placed that card in, unless IKI-22-R3 applies.
- **IKI-22-R2** (Ubiquitous) The server shall award a card's author 2 points for each "funniest" vote and 2 points for each "most accurate" vote the card received, unless IKI-22-R3 applies.
- **IKI-22-R3** (Ubiquitous) The server shall award no points for a card that was not chosen or that the host removed.
- **IKI-22-R4** (Event-driven) When Voting ends, the server shall compute every player's total as the sum over the cards they wrote.
- **IKI-22-R5** (Ubiquitous) The leaderboard shall rank players by total, highest first, give equal totals the same rank, and name all players in first rank as winners.
- **IKI-22-R6** (Ubiquitous) The leaderboard shall show each player's total split into points from cards chosen, funniest votes and most accurate votes.
- **IKI-22-R7** (Ubiquitous) The server shall name a "Funniest card" and a "Most accurate card" award for the card with the most votes in each category across the match, sharing the award on a tie.
- **IKI-22-R8** (Ubiquitous) Scoring shall be a pure calculation from the boards and votes, giving the same result every time for the same inputs.

### Worked example

| Card by Ana about Ben | Circles Ben placed it in | Funniest votes | Accurate votes | Points to Ana |
|---|---|---|---|---|
| "Fixing everyone's wifi" | good, needs, paid | 0 | 2 | 3 + 0 + 4 = 7 |
| "Napping professionally" | love | 3 | 0 | 1 + 6 + 0 = 7 |
| "Alphabetising spices" | not chosen | — | — | 0 |

## Diagram

```mermaid
flowchart TD
  A([Voting ended]) --> B["For each match card"]
  B --> C{Chosen and not removed?}
  C -- no --> Z["0 points"]
  C -- yes --> D["1 point per circle placed"]
  D --> E["+2 per funniest vote"]
  E --> F["+2 per most accurate vote"]
  F --> G["Add to the author's total"]
  Z --> G
  G --> H{More cards?}
  H -- yes --> B
  H -- no --> I["Rank players, equal totals share a rank"]
  I --> J["Find most-voted card in each category"]
  J --> K([ScoresPublished])
```

## Acceptance criteria

- Given the worked example, then Ana's total from these three cards is 14 (IKI-22-R1, IKI-22-R2, IKI-22-R3).
- Given a card placed in all four circles with no votes, then its author earns 4 points (IKI-22-R1).
- Given two players on 21 points and one on 18, then both leaders are rank 1 and winners, and the third is rank 3 (IKI-22-R5).
- Given the host removes a card during Voting, then it earns nothing and its votes are discarded (IKI-22-R3).
- Given the same boards and votes scored twice, then the totals are identical (IKI-22-R8).
- Given the leaderboard, then each row shows three sub-totals that add up to the total (IKI-22-R6).

## Notes and open questions

- A player earns nothing for their own board; points come only from cards they wrote for others.
- Implemented as the `ScoreCalculator` domain service (IKI-34), unit tested without a server.
- Open question: point values are first guesses and should be tuned in play-testing.
