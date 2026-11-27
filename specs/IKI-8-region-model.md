# IKI-8: Region model

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | High |
| Story points | 3 |
| Labels | solo, prototyped, domain |
| Component | Web client (Vue) |
| Depends on | IKI-4 |

## Summary

Defines how the set of circles on a card maps to one of 15 named regions. Both the solo results and the multiplayer mode (IKI-20, IKI-22) rely on this model.

## User story

As a player, I want each card to land in a clearly named place, so that I understand what its combination of circles means.

## Requirements (EARS)

- **IKI-8-R1** (Ubiquitous) The game shall assign every card to exactly one region, identified by the card's circles joined in the order love, good, needs, paid.
- **IKI-8-R2** (Ubiquitous) The game shall name the regions as in the table below and attach the listed note to each.
- **IKI-8-R3** (Ubiquitous) The game shall treat the four-circle region as Ikigai.
- **IKI-8-R4** (Ubiquitous) The game shall treat `love+paid` and `good+needs` as opposite pairs that have no area on the diagram and are reported under "Nearly there" (IKI-10).

| Region key | Name | Note |
|---|---|---|
| `love` | What you love | Pure enjoyment so far. Could it become a skill, help someone, or earn? |
| `good` | What you are good at | A strength on its own. Do you enjoy it? Does anyone need it? |
| `needs` | What the world needs | A need you have noticed. Where could you fit into it? |
| `paid` | What you can be paid for | A way to earn. Is there any joy or purpose in it for you? |
| `love+good` | Passion | You love it and you are good at it. |
| `love+needs` | Mission | You love it and the world needs it. |
| `good+paid` | Profession | You are good at it and it can pay. |
| `needs+paid` | Vocation | The world needs it and it can pay. |
| `love+good+needs` | Loved, skilled and needed | Fulfilling and useful, but nobody is paying for it yet. |
| `love+good+paid` | Loved, skilled and paid | Satisfying and it pays, but who else does it help? |
| `love+needs+paid` | Loved, needed and paid | Exciting and worthwhile, but the skill is still growing. |
| `good+needs+paid` | Skilled, needed and paid | Dependable and useful, but it does not light you up. |
| `love+paid` | Loved and paid | You would enjoy it and it could pay. Are you good at it yet, and who needs it? |
| `good+needs` | Skilled and needed | You can do it and it matters. Would you enjoy it, and could it pay? |
| `love+good+needs+paid` | Ikigai | You love it, you are good at it, the world needs it, and it can pay. |

## Diagram

```mermaid
flowchart TD
  C([Card with its circles]) --> N{How many circles?}
  N -- 1 --> S["Single circle region"]
  N -- 2 --> A{Adjacent circles?}
  A -- "love+good" --> P1[Passion]
  A -- "love+needs" --> P2[Mission]
  A -- "good+paid" --> P3[Profession]
  A -- "needs+paid" --> P4[Vocation]
  A -- "love+paid or good+needs" --> O["Opposite pair: Nearly there"]
  N -- 3 --> T["Three-circle region with a what-is-missing note"]
  N -- 4 --> I[Ikigai]
```

## Acceptance criteria

- Given a card with circles `[paid, love, good]` in any stored order, then its region key is `love+good+paid` (IKI-8-R1).
- Given one card for each of the 15 combinations, then each is reported under the name in the table (IKI-8-R2).
- Given a card in all four circles, then it is listed as an Ikigai candidate (IKI-8-R3).
- Given a `love+paid` card, then it has no badge on the diagram and appears under "Nearly there" (IKI-8-R4).

## Notes and open questions

- Opposite pairs have no area because, in this layout, the top and bottom circles only overlap where the left or right circle is also present, and likewise left and right.
- A card must have at least one circle; zero circles is prevented in IKI-4.
