# IKI-53: Visual design — tokens, style guide and review

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | platform, client, design, accessibility |
| Component | Web client (Vue) |
| Depends on | IKI-12, IKI-30, IKI-51 |

## Summary

How the game is kept looking like one game. Every colour, size and spacing comes from one small set of design tokens taken from the prototype. A style guide page shows every component side by side. A short visual language says what each colour means and how the game should feel. Each screen is looked at by a person against a fixed checklist before it is accepted, and the mechanical parts of that are checked automatically.

Tests can tell that a visual has changed. They cannot tell that it is good. This ticket therefore has both: rules a machine checks, and a review a person does.

## User story

As the game's designer, I want every screen built from the same few colours, sizes and parts, so that the game feels like one thing and a new screen cannot quietly look out of place.

## Requirements (EARS)

### Design tokens

- **IKI-53-R1** (Ubiquitous) The client shall define every colour, font size, font weight, spacing step, corner radius and shadow it uses as a design token in one tokens module, with the values in the tokens table as its starting set.
- **IKI-53-R2** (Ubiquitous) Components and views shall take every colour, size and spacing from a token and shall contain no literal colour, pixel size or font name of their own.
- **IKI-53-R3** (Unwanted behaviour) If a style in a component or view uses a colour, size or font that is not a token, then the client's build check shall fail and name the file and the value.
- **IKI-53-R4** (Ubiquitous) Each of the four circles shall have one colour token, and every place a circle is shown — card toggles, the diagram, the region panel, the results summary, the multiplayer boards and the printed sheets (IKI-36) — shall use that token.
- **IKI-53-R5** (Ubiquitous) Each circle colour shall have a paired text colour token that meets a contrast of 4.5 to 1 on it, and text placed on a circle colour shall use the paired token.
- **IKI-53-R6** (Ubiquitous) A circle colour shall not be used as the colour of text on the page or card background.
- **IKI-53-R7** (Optional feature) Where a dark theme is offered, each token shall have a dark value, and no component shall hold a rule of its own for the dark theme.

### Visual language

- **IKI-53-R8** (Ubiquitous) The repository shall hold a visual language document of no more than one page that states what each circle colour stands for, how the game should feel, and the practices in the never table.
- **IKI-53-R9** (Ubiquitous) A circle shall always be identified by its name or its icon as well as its colour (IKI-12-R4).
- **IKI-53-R10** (Ubiquitous) The client shall use one typeface family, the type sizes in the tokens table and no others.
- **IKI-53-R11** (Ubiquitous) Each screen shall have exactly one primary action, shown in the primary button style, and every other action on it shall use a quieter style.
- **IKI-53-R12** (Optional feature) Where motion is used, it shall last no longer than 300 milliseconds, shall show a change of state rather than decorate, and shall be removed when the user has asked for reduced motion (IKI-12-R6).

### Style guide page

- **IKI-53-R13** (Ubiquitous) The gallery (IKI-51-R10) shall have a style guide page that shows every token as a swatch or sample with its name, and every shared component in each of its states.
- **IKI-53-R14** (Ubiquitous) The style guide page shall show the four circle colours together, each with its name, its icon and its paired text colour, and the 15 region colours that mixing them gives in the diagram.
- **IKI-53-R15** (Unwanted behaviour) If a shared component has no entry on the style guide page, then the client's build check shall fail and name the component.
- **IKI-53-R16** (Ubiquitous) The style guide page shall be shown at phone, tablet and desktop widths and in each theme offered, using the gallery's switches (IKI-51-R12).

### Review by a person

- **IKI-53-R17** (Event-driven) When a screen is first shown in a preview, a person shall check it against the review checklist and record the result on the screen's ticket before the screen is accepted.
- **IKI-53-R18** (Unwanted behaviour) If a screen fails an item on the review checklist, then the screen shall not be accepted and the failed item shall be recorded on its ticket.
- **IKI-53-R19** (Event-driven) When a token's value is changed, the change shall be shown on the style guide page in a preview and approved by a person before it is merged.

### Checks a machine does

- **IKI-53-R20** (Ubiquitous) The screen journeys (IKI-28-R14) shall fail on any text whose contrast with its background is below 4.5 to 1, and on any control boundary or diagram edge below 3 to 1.
- **IKI-53-R21** (Ubiquitous) The style guide page shall be compared with a saved image in each theme, so that an unplanned change to a token or a shared component fails a test (IKI-28-R15 to IKI-28-R18).
- **IKI-53-R22** (State-driven) While the viewport is 375 pixels wide, no screen shall scroll horizontally and no text shall be cut off (IKI-12-R7).
- **IKI-53-R23** (Ubiquitous) Each kind of card in the solo game — deck card, prompt card, own card, friend card, duel and second look — shall have one shape of its own, and every card of that kind on the table shall show that shape beside the words that name the kind.
- **IKI-53-R24** (Ubiquitous) Each card in a list of kept cards shall show the shape of who wrote it: the deck shape, the own card shape or the friend card shape.
- **IKI-53-R25** (Ubiquitous) The style guide page shall show the six card shapes together, each with the name of its kind.

### Tokens

The starting values are taken from the prototype `index.html`, so that the Vue application looks like the game that already exists.

| Token | Value | Used for |
|---|---|---|
| `colour.background` | `#faf5ee` | Page background |
| `colour.surface` | `#ffffff` | Cards and panels |
| `colour.ink` | `#2a211c` | Text |
| `colour.muted` | `#6b5f57` | Secondary text |
| `colour.line` | `#e2d8cb` | Borders and dividers |
| `colour.circle.love` | `#2baa8a` | What you love |
| `colour.circle.good` | `#f9c51d` | What you are good at |
| `colour.circle.needs` | `#e43f85` | What the world needs |
| `colour.circle.paid` | `#df5f1e` | What you can be paid for |
| `radius.card` | 18 px | Cards, mode buttons |
| `radius.control` | 14 px | Toggles, inputs |
| `radius.pill` | 999 px | Chips, progress bar |
| `space.1` to `space.6` | 4, 8, 12, 16, 24, 32 px | All gaps and padding |
| `type.small`, `type.body`, `type.card`, `type.title` | 0.85, 1, 1.25, 1.6 rem | All text |
| `motion.fast`, `motion.slow` | 150, 300 ms | State changes |

### Never

| Practice | Why |
|---|---|
| Colour as the only way to tell circles apart | Not everyone sees the four colours as different (IKI-12-R4) |
| A circle colour as text on the page | None of the four reaches 4.5 to 1 on the background |
| A one-off colour, size or radius in a component | It is how a screen comes to look out of place |
| Two primary buttons on one screen | A first-time player must know what to do next |
| Motion that loops or draws the eye away from the card | The game is reflective, not an arcade game |
| An image or icon that carries meaning with no text alternative | Screen readers and printed sheets lose it |

### Review checklist

| # | Question |
|---|---|
| 1 | Does it use only tokens, with nothing that looks one-off? |
| 2 | Is each circle the same colour, name and icon as everywhere else? |
| 3 | Is the meaning clear without colour, for example in greyscale? |
| 4 | Is there one obvious next thing to do? |
| 5 | Does it read and work at phone width, with nothing cut off? |
| 6 | Does it sit well beside the screens before and after it? |
| 7 | Would a person seeing it for the first time know what it is for? |
| 8 | Does it feel calm and personal, in keeping with a game about someone's life? |

## Diagram

```mermaid
flowchart TD
  P["Prototype index.html<br/>its colours and sizes"] --> T["Tokens module<br/>one place for every value"]
  V["Visual language<br/>one page"] --> T
  T --> C["Shared components"]
  C --> S["Screens"]
  T --> G["Style guide page in the gallery"]
  C --> G
  G --> R{"Person reviews a preview<br/>against the checklist"}
  S --> R
  R -- "fails an item" --> C
  R -- "accepted" --> A["Screen accepted,<br/>journeys written (IKI-28-R12)"]
```

```mermaid
flowchart LR
  subgraph machine ["A machine checks"]
    L["Only tokens used<br/>IKI-53-R3"]
    K["Contrast<br/>IKI-53-R20"]
    I["Style guide image unchanged<br/>IKI-53-R21"]
    W["No overflow at phone width<br/>IKI-53-R22"]
  end
  subgraph person ["A person checks"]
    Q["Does it fit the game?<br/>checklist items 4, 6, 7, 8"]
  end
  machine --> OK{"Both pass?"}
  person --> OK
  OK -- yes --> Acc["Accepted"]
  OK -- no --> Back["Back to the component"]
```

## Acceptance criteria

- Given a component style that sets `color: #2baa8a`, when the build check runs, then it fails and names the file and the value; given the same style using the love token, then it passes (IKI-53-R2, IKI-53-R3).
- Given the love token changed to another green, then the toggle, the diagram circle, the region panel and the printed sheet all change with it and no other file is edited (IKI-53-R4).
- Given text on each circle colour, then its measured contrast with that colour is at least 4.5 to 1 (IKI-53-R5).
- Given any screen in greyscale, then each circle can still be told apart by its name or icon (IKI-53-R9).
- Given any screen, then it has one button in the primary style (IKI-53-R11).
- Given reduced motion is set, then no card or diagram animates (IKI-53-R12).
- Given the style guide page, then every token in the tokens table and every shared component appears on it, and removing a component's entry fails the build check (IKI-53-R13, IKI-53-R15).
- Given a screen's first preview, then its ticket shows the checklist with each item passed or failed before the screen is marked accepted (IKI-53-R17, IKI-53-R18).
- Given a token changed without the saved style guide image being replaced, then the image test fails (IKI-53-R21).
- Given a 375 pixel wide viewport, then no screen in the gallery scrolls sideways (IKI-53-R22).
- Given a deck card, a prompt card, an own card, a card from a friend, a duel and a second look on the table in turn, then each shows a different shape, and the same kind shows the same shape each time (IKI-53-R23).
- Given the six shapes, then no two have the same outline, and each is hidden from a screen reader, which reads the words beside it (IKI-53-R23).
- Given a results list with a deck card, a card the player wrote and a card a friend wrote, then the three rows show the deck, own and friend shapes, and the tags "yours" and "friend" are still there (IKI-53-R24, IKI-10-R3).
- Given the style guide page, then it shows six card shapes with their names (IKI-53-R25).

## Notes and open questions

- Measured on 2026-11-27 against the prototype's values: as text on the page background the four circle colours reach 2.68 (love), 1.49 (good), 3.62 (needs) and 3.34 (paid) to 1, all below 4.5, which is why IKI-53-R6 forbids it. The ink colour on each circle reaches 5.42, 9.78, 4.01 and 4.35 to 1, so ink passes on love and good but falls short on needs and paid. IKI-53-R5 therefore needs either a darker paired text colour for those two or a slightly lighter needs and paid.
- Open question: the yellow of the good circle reaches only 1.49 to 1 against the page background, below the 3 to 1 that IKI-53-R20 asks of a diagram edge. Options are an outline in the ink colour around each circle, a darker yellow, or a darker page background behind the diagram. An outline changes the look least and is assumed.
- The 15 region colours come from blending the four circle colours, as the prototype does with a multiply blend. They are shown on the style guide page (IKI-53-R14) but are not tokens of their own, so that a change to a circle colour carries through.
- This ticket does not choose a component library. IKI-30 assumes the prototype's hand-written styles are carried over, and the tokens are how they are carried.
- Items 4, 6, 7 and 8 of the checklist are judgement and stay with a person. Items 1, 2, 3 and 5 are backed by the machine checks, so the review confirms them rather than discovering them.
- IKI-53-R23 to IKI-53-R25 were added and built on 2026-11-28. The shapes are a stack of cards (deck), a speech bubble with a question mark (prompt), a pencil (own), a person (friend), two cards side by side (duel) and an eye (second look). They are drawn in the colour of the text around them, in the shared component `CardKindIcon`. A shape is never the only sign of a kind: the words beside it name the kind. In a list of kept cards an answer to a prompt shows the own card shape, as it carries the tag "yours" (IKI-10-R3).
- Not covered: the cards of a match, which are told apart by their circle (IKI-53-R9), and the printed cards, which are told apart by their layout and pattern (IKI-36). Open question: should the printed deck, prompt and blank cards carry these shapes too?
- IKI-53-R12 limits one move to 300 milliseconds. Since 2026-11-28 some changes are shown as a sequence of such moves, one starting as another ends: the diagram coming together is the longest. IKI-63 says which moves there are and limits a sequence to 1.5 seconds. Both tokens, `motion.fast` and `motion.slow`, are unchanged.
- Open question: is a dark theme wanted for the first release? IKI-53-R7 only says how it is done if it is.
