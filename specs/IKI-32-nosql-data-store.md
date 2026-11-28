# IKI-32: NoSQL data store

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | Highest |
| Story points | 5 |
| Labels | platform, storage |
| Component | Game server, Infrastructure |
| Depends on | IKI-34 |

## Summary

All persistent data lives in Azure Cosmos DB for NoSQL in serverless mode: one document per aggregate, read and written by key, expiring automatically. This keeps cost close to zero when nobody is playing.

## User story

As the owner of the game, I want storage that costs almost nothing at low traffic and needs no maintenance, so that the game can stay online cheaply.

## Requirements (EARS)

- **IKI-32-R1** (Ubiquitous) The store shall be one Cosmos DB for NoSQL account in serverless capacity mode with one database named `ikigai`.
- **IKI-32-R2** (Ubiquitous) The database shall have the containers in the container table, with the stated partition keys and time-to-live.
- **IKI-32-R3** (Ubiquitous) Each aggregate (IKI-34) shall be stored as one JSON document, and every read and write shall be a point operation by id and partition key.
- **IKI-32-R4** (Event-driven) When the server saves a room, it shall send the document's entity tag as a precondition.
- **IKI-32-R5** (Unwanted behaviour) If a save fails its precondition because another instance saved first, then the server shall reload the room, reapply the command once, and return a retryable error if it fails again.
- **IKI-32-R6** (Event-driven) When a document is written, its time-to-live shall restart, so that expiry is measured from the last activity.
- **IKI-32-R7** (Ubiquitous) Each document shall carry a `schemaVersion`, and the server shall upgrade older versions on read.
- **IKI-32-R8** (Ubiquitous) The domain layer shall depend on repository interfaces only, and the Cosmos DB implementation shall live in the infrastructure layer (IKI-34).
- **IKI-32-R9** (Optional feature) Where the server runs locally or in tests, it shall use the Cosmos DB emulator or an in-memory repository selected by configuration.
- **IKI-32-R10** (Ubiquitous) Containers shall index only the properties used by queries, and shall exclude card text and player names from indexing.

### Containers

| Container | Document | Id | Partition key | Time-to-live | Written by |
|---|---|---|---|---|---|
| `players` | Anonymous player | playerId | `/id` | 180 days | IKI-33 |
| `soloGames` | Solo game aggregate | playerId | `/playerId` | 180 days | IKI-11 |
| `rooms` | Room aggregate including its match | roomCode | `/roomCode` | 24 hours | IKI-17 to IKI-24 |
| `keys` | The keys that sign player tokens, one document | `token-signing` | `/id` | never | IKI-33 |

### Example room document, shortened

```json
{
  "id": "K7QXM",
  "roomCode": "K7QXM",
  "schemaVersion": 1,
  "version": 42,
  "phase": "Building",
  "deadlineUtc": "2026-11-25T19:42:00Z",
  "hostId": "p_1",
  "settings": { "writingSeconds": 360, "buildingSeconds": 180, "votingSeconds": 45, "choicePercent": 50, "showAuthors": true },
  "players": [ { "playerId": "p_1", "displayName": "Ana", "seat": 0, "connected": true, "ready": true } ],
  "match": {
    "slots": [ { "slotId": "s_1", "authorId": "p_1", "subjectId": "p_2", "circle": "good", "text": "Fixing everyone's wifi" } ],
    "cards": [ { "cardId": "c_1", "authorId": "p_1", "subjectId": "p_2", "suggestedCircle": "good", "text": "Fixing everyone's wifi", "circles": ["good", "needs"], "removed": false } ],
    "boards": [ { "subjectId": "p_2", "submitted": false } ],
    "votes": [ { "voterId": "p_3", "subjectId": "p_2", "category": "accurate", "cardId": "c_1" } ],
    "revealIndex": 0
  },
  "ttl": 86400
}
```

## Diagram

```mermaid
erDiagram
  PLAYER ||--o| SOLO_GAME : owns
  PLAYER }o--o{ ROOM : "is seated in"
  ROOM ||--o| MATCH : contains
  MATCH ||--o{ WRITING_SLOT : has
  MATCH ||--o{ MATCH_CARD : has
  MATCH ||--o{ BOARD : has
  MATCH ||--o{ VOTE : has
  SOLO_GAME ||--o{ SOLO_CARD : has
  PLAYER {
    string id PK
    datetime createdUtc
    int ttl
  }
  SOLO_GAME {
    string id PK
    string playerId
    string phase
    string mode
    int pos
    int ttl
  }
  ROOM {
    string id PK
    string roomCode
    int version
    string phase
    datetime deadlineUtc
    string hostId
    int ttl
  }
  MATCH_CARD {
    string cardId
    string authorId
    string subjectId
    string text
    string circles
  }
  VOTE {
    string voterId
    string subjectId
    string category
    string cardId
  }
```

```mermaid
sequenceDiagram
  participant A as Instance A
  participant B as Instance B
  participant D as Cosmos DB
  A->>D: Read room K7QXM, tag v41
  B->>D: Read room K7QXM, tag v41
  A->>D: Replace if tag is v41
  D-->>A: Stored, tag v42
  B->>D: Replace if tag is v41
  D-->>B: Precondition failed
  B->>D: Read room, tag v42
  B->>B: Reapply command
  B->>D: Replace if tag is v42
  D-->>B: Stored, tag v43
```

## Acceptance criteria

- Given the deployed account, then it is serverless and holds the three containers with the listed partition keys and time-to-live (IKI-32-R1, IKI-32-R2).
- Given telemetry for a full match, then every store call is a point read or a replace, and no query runs (IKI-32-R3).
- Given two commands for one room handled at the same moment by two instances, then both take effect and the room version rises by two (IKI-32-R4, IKI-32-R5).
- Given a room last written 24 hours ago, then it no longer exists (IKI-32-R6).
- Given the domain project, then it has no reference to the Cosmos DB package (IKI-32-R8).
- Given the integration tests, then they pass against the emulator with no Azure access (IKI-32-R9).

## Notes and open questions

- Why Cosmos DB serverless: it bills per request and per stored gigabyte with no hourly minimum, fits whole-document aggregates, has built-in expiry, and works with managed identity. If the subscription's free-tier discount is unused, a provisioned free-tier account is an equally cheap alternative.
- Cheaper still but more limited: Azure Table Storage. It lacks nested documents and per-item expiry, so each aggregate would be stored as a serialised blob with a cleanup job. The repository interface in IKI-34 allows that swap without touching the domain.
- The whole room is one document because it is small (IKI-27-R6) and always read and written together.
- For IKI-32-R9 the server has two local stores behind the same interface as the Cosmos DB one, chosen with the `Store:Kind` setting: `memory`, used by the tests, and `file`, which keeps each document as a file so that a game on one machine outlives a restart. With `file` the token signing key is made once and kept in the same folder, outside source control (IKI-33-R8). A third kind, `cosmos`, is the Cosmos DB store: it needs `Store:Endpoint`, the address of the account, and signs in with the server's Azure identity.
- A room's document also keeps `ruleSetId` and `ruleSetVersion` while a match is being played (IKI-50-R6). They are left out in the lobby. The `schemaVersion` stays 1: a document written before these were added has neither, and its match is read as played under the first standard rule set.
- The example document is a sketch. The stored document puts the room's own state under a `room` property, beside `id`, `roomCode`, `schemaVersion`, `deadlineUtc` and `ttl`, and also keeps when each disconnected player went (IKI-24).
- The Cosmos DB store has tests of its own, which run only where the environment variable `IKIGAI_COSMOS_ENDPOINT` names an account or the emulator. They have not been run yet. The store itself has run in the `dev` environment since 2026-11-28, where a whole match, the players and the signing key were kept in it. That shows reading, creating and replacing by tag; it does not show what happens when two writers meet, or expiry, which only those tests and time will.
- One call is not a point operation: when the server starts it lists the ids of the `rooms` container, to mark every player as gone and to watch the timers again (IKI-24). No query runs while a match is played. Open question: IKI-32-R3 says every read is a point operation; either its wording should allow this one listing, or the listing should go.
- For IKI-32-R10 the containers index nothing but the id and the partition key, since every read during play is by id.
- No query is needed to find rooms whose timer has run out: each instance remembers the next time each room it has loaded needs looking at, and learns it again when a room is loaded after a restart.
