# IKI-56: An ending worth reaching — reading, ikigai sentence, then and now, picture

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-1 |
| Status | To Do |
| Priority | Medium |
| Story points | 8 |
| Labels | solo, results |
| Component | Web client (Vue), API |
| Depends on | IKI-8, IKI-9, IKI-10, IKI-11 |

## Summary

The results screen gains four things: a short reading of the player's cards in words, a sentence "My ikigai is ..." that the player finishes, a comparison with the last game, and a picture of the diagram to save or share.

## User story

As a player, I want the end of the game to tell me something and give me something to keep, so that finishing feels worth it.

## Requirements (EARS)

The reading:

- **IKI-56-R1** (State-driven) While at least one card is kept, the results screen shall show a reading of one or two sentences above the diagram.
- **IKI-56-R2** (State-driven) While the four circles do not all hold the same number of kept cards, the first sentence of the reading shall name the circle with the most cards and the circle with the fewest, with their counts, taking the circles in the order love, good, needs, paid when counts tie.
- **IKI-56-R3** (State-driven) While the four circles all hold the same number of kept cards, the first sentence of the reading shall say that the circles are even and give that number.
- **IKI-56-R4** (State-driven) While more than half of the kept cards have the source `own` or `prompt`, the reading shall add the sentence "Most of what you kept, you wrote yourself."
- **IKI-56-R5** (Ubiquitous) The reading shall state only counts of the player's cards and shall give no advice.

The ikigai sentence:

- **IKI-56-R6** (Event-driven) When the results screen opens and the player has not edited the ikigai sentence, the game shall write it as "My ikigai is" followed by the texts of up to 3 cards that are in all four circles, oldest first.
- **IKI-56-R7** (Event-driven) When the player edits the ikigai sentence, the game shall clean it as card text is cleaned (IKI-5-R7), limit it to 300 characters, and save it with the game.
- **IKI-56-R8** (State-driven) While the player has edited the ikigai sentence, the game shall leave it as the player wrote it when cards change.
- **IKI-56-R9** (Event-driven) When the player chooses "Write it from my cards", the game shall write the ikigai sentence again as IKI-56-R6 describes and treat it as not edited.
- **IKI-56-R10** (Ubiquitous) The client and the API shall each clean the ikigai sentence of a saved game as card text is cleaned and cut it to 300 characters.

Then and now:

- **IKI-56-R11** (Event-driven) When the player confirms "Play again" with at least one card kept, the game shall, before erasing the saved game, store in the browser a last result of the date, the number of kept cards in each circle and in each region, and the ikigai sentence.
- **IKI-56-R12** (State-driven) While a last result is stored and at least one card is kept, the results screen shall show, under the heading "Then and now", each circle's count then and now, and the last ikigai sentence with its date.
- **IKI-56-R13** (Ubiquitous) The game shall keep one last result only, and only in the browser.
- **IKI-56-R14** (Event-driven) When the player chooses "Forget my last game" and confirms, the game shall remove the last result.

The picture:

- **IKI-56-R15** (Event-driven) When the player chooses "Save as picture", the game shall make a PNG image of 1080 by 1350 pixels that holds the diagram with its count badges, the ikigai sentence, and the game's name and web address, and shall download it as `my-ikigai.png`.
- **IKI-56-R16** (Optional feature) Where the browser can share files, the game shall offer "Share", which hands the same picture to the device's share sheet.
- **IKI-56-R17** (Ubiquitous) The picture shall hold no card text other than the ikigai sentence, and nothing that identifies the player.
- **IKI-56-R18** (Unwanted behaviour) If the picture cannot be made, then the game shall show "The picture could not be made." and leave the results as they are.

## Diagram

```mermaid
flowchart TD
  A([Results opened]) --> B{Any cards kept?}
  B -- no --> E["Lead sentence of IKI-10 only"]
  B -- yes --> C["Reading: fullest and emptiest circle, or even"]
  C --> D{Sentence edited by the player?}
  D -- no --> F["Write: My ikigai is, then up to 3 centre cards"]
  D -- yes --> G["Keep the player's sentence"]
  F --> H{Last result stored?}
  G --> H
  H -- yes --> I["Then and now: counts and last sentence"]
  H -- no --> J["Diagram and summary (IKI-9, IKI-10)"]
  I --> J
  J -- "Save as picture" --> K["PNG: diagram, counts, sentence, game's name"]
  J -- "Play again, confirmed" --> L["Store the last result, then erase the game"]
```

## Acceptance criteria

- Given 9 kept cards in love, 4 in good, 3 in needs and 1 in paid, then the reading starts "You kept 9 cards for what you love and 1 for what you can be paid for." (IKI-56-R1, IKI-56-R2).
- Given love and good both hold 5 cards and needs and paid both hold 2, then the reading names love as the most and needs as the fewest (IKI-56-R2).
- Given every circle holds 3 cards, then the reading starts "Your four circles are even, with 3 cards each." (IKI-56-R3).
- Given 10 kept cards of which 6 have the source `own` or `prompt`, then the reading ends "Most of what you kept, you wrote yourself."; given 5 of 10, then it does not (IKI-56-R4).
- Given no kept cards, then no reading is shown (IKI-56-R1).
- Given any game, then the reading holds no sentence that tells the player what to do (IKI-56-R5).
- Given cards "teaching" and "growing veg" in all four circles, kept in that order, when the results open, then the sentence reads "My ikigai is teaching and growing veg." (IKI-56-R6).
- Given no card in all four circles, when the results open, then the sentence field holds "My ikigai is" and the player can write the rest (IKI-56-R6).
- Given the player changed the sentence, when they go back, keep another card in all four circles and return, then the sentence is as they wrote it; when they choose "Write it from my cards", then it names the cards again (IKI-56-R8, IKI-56-R9).
- Given a sentence of 500 characters with repeated spaces and `<b>` in it, when it is saved, then the stored sentence has single spaces and at most 300 characters and is shown as plain text, and the API cleans the same sentence in the same way (IKI-56-R7, IKI-56-R10).
- Given a finished game, when "Play again" is confirmed and a new game reaches the results, then "Then and now" shows each circle's two counts and the last sentence with its date (IKI-56-R11, IKI-56-R12).
- Given two games have been played again, then only the later one is the last result, and no request to the API carries it (IKI-56-R13).
- Given "Forget my last game" is confirmed, then "Then and now" is gone after a reload (IKI-56-R14).
- Given "Save as picture" is chosen, then a file `my-ikigai.png` of 1080 by 1350 pixels is downloaded, and it shows the count badges and the sentence and no other card text (IKI-56-R15, IKI-56-R17).
- Given a browser that can share files, then a "Share" button is shown; given one that cannot, then it is not (IKI-56-R16).
- Given the picture cannot be made, then the message is shown and the results screen is unchanged (IKI-56-R18).

## Notes and open questions

- Decided on 2026-11-28, with IKI-54 and IKI-55, to make the solo game more entertaining. Nothing here is in the prototype `index.html`.
- The reading is counts in words. It does not take the place of the lead sentence of IKI-10, and it is not coaching, which stays out of scope there.
- The circles are named in the reading as "what you love", "what you are good at", "what the world needs" and "what you can be paid for". A count of 1 reads "1 card".
- With one centre card the sentence is "My ikigai is X." With two, "X and Y." With three, "X, Y and Z." With the final cut of IKI-54 there are never more than 3; without it, the 3 oldest are used.
- The saved game (IKI-11) gains the ikigai sentence and whether the player has edited it. A saved game without them is still valid. The sentence is the player's own text: it is not logged (IKI-25-R10).
- The last result is kept in the browser only, so that "Play again" still erases everything the store holds (IKI-11-R9). On another device there is no "Then and now". Open question: should the last result follow the player in the store?
- The picture is made in the browser. Nothing is uploaded, and the game does not post anywhere: the player's device does the sharing.
- The picture takes its colours from the design tokens (IKI-53) and has the ikigai sentence as its text alternative where it is shown on the page (IKI-12).
- The logbook of a voyage (IKI-62) also states counts in words, but about the voyage: what went where, at which island. The reading of this ticket is about the kept cards on the results screen, whatever game they came from. When this ticket is built, the two must not say the same thing twice on one screen.
- Out of scope: a public page for a result, a history of more than one game, and a picture of a match (IKI-23).
- Not in a delivery slice of IKI-51 yet. A slice must be added before this is built.
