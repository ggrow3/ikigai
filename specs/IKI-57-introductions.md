# IKI-57: Introductions — questions for players who do not know each other

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Medium |
| Story points | 8 |
| Labels | multiplayer, game-design, privacy |
| Component | Web client (Vue), Game server |
| Depends on | IKI-14, IKI-16, IKI-18, IKI-19, IKI-25 |

## Summary

Where the players do not know each other, the host turns on Introductions. Each player then answers six short questions in the Lobby: three about their life and three about how they are with other people. During Writing, each author sees the answers of the players they write about, and guesses their ikigai from them.

## User story

As a player in a room of people I have just met, I want to read a little about each of them, so that I can write cards about them that are more than a guess.

## Requirements (EARS)

Turning it on:

- **IKI-57-R1** (Ubiquitous) The match settings shall include "Introductions", which is on or off and starts off.
- **IKI-57-R2** (Event-driven) When the host turns Introductions on in a room that has no introduction questions, the server shall choose 3 biographical questions and 3 interpersonal questions at random from the lists below and keep them for the room.
- **IKI-57-R3** (Ubiquitous) The server shall ask every player of a room the same introduction questions.

Answering in the Lobby:

- **IKI-57-R4** (State-driven) While in the Lobby with Introductions on, each client shall show its player the room's introduction questions, each with a text field, under the words "The people you write about will read your answers. Leave out anything you would rather not share."
- **IKI-57-R5** (Event-driven) When a player stops typing in an answer for one second or leaves the field, the client shall send the text and the server shall store it against that player and that question.
- **IKI-57-R6** (Ubiquitous) The server shall clean an introduction answer as it cleans card text and shall accept at most 120 characters.
- **IKI-57-R7** (Event-driven) When a player saves an empty answer, the server shall remove that player's answer to that question.
- **IKI-57-R8** (State-driven) While in the Lobby with Introductions on, every client shall show for each player how many questions they have answered out of 6, without showing any answer.
- **IKI-57-R9** (Unwanted behaviour) If a client saves an introduction answer while Introductions is off, then the server shall refuse with `IntroductionsOff`.
- **IKI-57-R10** (Unwanted behaviour) If a client saves an introduction answer in a phase other than the Lobby, then the server shall refuse with `WrongPhase`.

Reading during Writing:

- **IKI-57-R11** (Event-driven) When a match starts with Introductions on, the server shall send each author the introduction answers of the subjects of that author's writing slots, and of no other player.
- **IKI-57-R12** (State-driven) While in Writing with Introductions on, each client shall show, above each subject's slots, that subject's answers with their questions, or the words "NAME gave no introduction" where the subject answered none.
- **IKI-57-R13** (Ubiquitous) The server shall start a match whether or not every player has answered.

Privacy:

- **IKI-57-R14** (Ubiquitous) The server shall send a player's introduction answers to no one but that player before Writing, and to no spectator at any time.
- **IKI-57-R15** (Event-driven) When a player leaves the room or the host removes them, the server shall delete that player's introduction answers.
- **IKI-57-R16** (Ubiquitous) The server shall not write introduction answers to logs or telemetry, and shall delete them with the room (IKI-24-R11).
- **IKI-57-R17** (Event-driven) When the host turns Introductions off in the Lobby, the server shall keep the answers already given and shall send them to no author while it is off.

Playing again:

- **IKI-57-R18** (Event-driven) When the room returns to the Lobby for another match, the server shall keep the room's introduction questions and each player's answers, and each player shall be able to change their own.

### Biographical questions

| Id | Question |
|---|---|
| bio-1 | What do you do for work, or what did you study? |
| bio-2 | What did you love doing when you were ten? |
| bio-3 | Where did you grow up, and where do you live now? |
| bio-4 | What does a free Saturday look like for you? |
| bio-5 | What is a skill you taught yourself? |
| bio-6 | What was your first job? |
| bio-7 | What have you made or done that you are proud of? |
| bio-8 | What would you study if you had a free year? |

### Interpersonal questions

| Id | Question |
|---|---|
| people-1 | What do friends come to you for? |
| people-2 | What do people thank you for? |
| people-3 | In a group, do you lead, plan, listen or make people laugh? |
| people-4 | What compliment do you hear most often? |
| people-5 | What would you gladly help a stranger with? |
| people-6 | What could you talk about for an hour? |
| people-7 | What do you wish more people cared about? |
| people-8 | Who do you most like to spend time with: children, older people, animals, a team, or nobody for a while? |

## Diagram

```mermaid
sequenceDiagram
  actor H as Host
  actor P as Player
  participant C as Vue client
  participant S as Game server
  participant A as Authors' clients
  H->>S: UpdateSettings, Introductions on
  S->>S: Choose 3 biographical and 3 interpersonal questions
  S-->>C: SettingsChanged, IntroductionChanged with the questions
  loop Each question the player wants to answer
    P->>C: Types an answer
    C->>S: SaveIntroduction
    S->>S: Clean the text, keep it for this player
    S-->>A: IntroductionChanged, counts only
  end
  H->>S: StartMatch
  S-->>A: PhaseChanged Writing, SlotsAssigned
  S-->>A: IntroductionsShown, answers of this author's subjects only
  A->>A: Show each subject's answers above their slots
```

## Acceptance criteria

- Given a new room, then Introductions is off and the lobby shows no questions (IKI-57-R1).
- Given the host turns Introductions on, then every player's lobby shows the same 6 questions, 3 from each list (IKI-57-R2, IKI-57-R3, IKI-57-R4).
- Given the host turns Introductions off and on again, then the 6 questions are the ones chosen the first time (IKI-57-R2).
- Given a player types "I teach maths" and waits one second, then that player's count reads 1 of 6 on every device, and a recording of the messages to another device holds no answer text (IKI-57-R5, IKI-57-R8, IKI-57-R14).
- Given an answer of 130 characters, then it is refused with `TextInvalid` and the stored answer does not change (IKI-57-R6).
- Given a player clears an answer they gave, then their count goes down by one (IKI-57-R7).
- Given Introductions is off, when a forged `SaveIntroduction` arrives, then it is refused with `IntroductionsOff`; given a match in Writing, then with `WrongPhase` (IKI-57-R9, IKI-57-R10).
- Given 4 players with Introductions on, when the match starts, then each author's device holds the answers of the 3 other players and shows them above those players' slots (IKI-57-R11, IKI-57-R12).
- Given 12 players in the Large group variant, when the match starts, then each author's device holds the answers of the subjects of their own slots and of no one else (IKI-57-R11).
- Given a player who answered nothing, when the match starts, then it starts, and their authors read "NAME gave no introduction" (IKI-57-R12, IKI-57-R13).
- Given someone joins as a spectator during Writing, then no message to their device holds an introduction answer (IKI-57-R14).
- Given a player with 4 answers leaves the room, then the stored room holds none of them (IKI-57-R15).
- Given a match played with Introductions on, then a search of the server's logs and telemetry for an answer's text finds nothing (IKI-57-R16).
- Given the host turns Introductions off after answers were given and starts the match, then no author is sent any answer; given it is turned on again in the next Lobby, then each player finds their own answers (IKI-57-R17, IKI-57-R18).
- Given Scores is showing, when the host chooses Play again, then the lobby shows the same 6 questions and each player's own answers, ready to change (IKI-57-R18).

## Notes and open questions

- Decided on 2026-11-28. The cards of a match are written by the other players (IKI-19), which works among friends. Among strangers an author has nothing to go on. The introductions give them something.
- The introductions are answered in the Lobby and are not a phase. IKI-50 holds the phases and their order as fixed, and IKI-14-R1 is unchanged. Players answer while the others arrive, so a match takes no longer. A timed phase of its own between Lobby and Writing was considered and turned down on 2026-11-28: it would change IKI-14-R1, IKI-13-R2, the `Phase` list of IKI-16 and the timers of IKI-24.
- The host decides when to start, as now. The counts of IKI-57-R8 tell them who is still answering.
- An answer is personal data. IKI-25-R9 is reworded in the same change to allow it. The join screen's words (IKI-25-R12) already say that the people in the room see what you write.
- A player unseated for being away too long in the Lobby (IKI-24-R7) has not left: their answers stay with the room and are theirs again when they come back. No one is sent them meanwhile.
- The answers are not cards. They are not placed, voted for or scored, and they are not shown at Reveal. Open question: should a subject's introduction be shown beside their board at Reveal?
- The host has no control to remove an answer, and cannot read the answers of players they do not write about. Removing the player (IKI-18-R6) deletes the answers. Open question: is a "remove answer" control wanted, as for cards (IKI-25-R8)?
- In the Duo variant each player reads the other's answers. In the Large group variant an author writes about some of the players only (IKI-40) and is sent those players' answers only.
- The numbers 3, 3 and 120 and the starting value "off" are fixed. They are written in the requirements above, as the 80 characters of a card and the 20 of a name are, and are not among the dynamic values of IKI-50: a rule set that gave another number would contradict IKI-57-R2 or IKI-57-R6. The domain holds each once, by name, beside the question lists.
- The contract of IKI-16 gains the command `SaveIntroduction`, the events `IntroductionChanged` and `IntroductionsShown`, the error code `IntroductionsOff`, the setting `introductions` and the snapshot field `introduction`.
- New terms in the ubiquitous language (IKI-34): Introduction, Introduction question, Introduction answer.
- The questions are in English, like every text of the game. Open question: are these sixteen the right ones? Each is meant to point at one or two circles without naming them.
- The solo friend round (IKI-7) is played by someone who knows the player, so it has no introductions.
- This is delivery slice 10 of IKI-51.
- Built on 2026-11-28, server and client, every requirement here. Choices made where this ticket leaves room:
  - The room's six questions are shown biographical first, each kind in the order of its list.
  - The answer length is written in the domain as one and a half cards, which is 120: a frozen test of IKI-50-R1 lets no domain file write a timer of the standard rules as a number, and 120 is also one of those.
  - `IntroductionChanged` carries the questions and every seated player's count each time. It is sent when the questions are chosen, when an answer is saved, and when a player who was unseated for being away comes back with answers.
  - `IntroductionsShown` is sent to each player of the match with `PhaseChanged` and `SlotsAssigned`, as one version.
  - The client keeps the setting optional in its own types: a server or stand-in that does not name it is read as off.
  - The lobby shows the form under the players and the settings. Each question is marked "About your life" or "About you and other people".
  - In demo mode the simulated players answer by themselves once the host turns Introductions on. The stand-in has its own copy of the sixteen questions.
  - Not checked by a test: that answers stay out of logs and telemetry (IKI-57-R16). The server records a command without its arguments (IKI-25-R10), and that test was not widened to introductions.
  - No screen journey (Playwright) was written; the screen has not been accepted yet (IKI-42-R19).
- A player who leaves in the middle of a match keeps their seat (IKI-24), but their answers are deleted all the same (IKI-57-R15). The authors who were sent them at the start keep what they were sent until the match ends.
- A question id the room did not choose is refused with `TextInvalid`, as an answer that is too long is.
