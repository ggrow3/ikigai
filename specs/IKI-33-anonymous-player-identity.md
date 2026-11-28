# IKI-33: Anonymous player identity

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | High |
| Story points | 5 |
| Labels | platform, identity, security |
| Component | Game server, Web client (Vue) |
| Depends on | IKI-32 |

## Summary

Each browser is given an anonymous player identity and a signed token on first use. The token authorises the REST API and the SignalR hub, and lets a player return to their solo game or their seat in a room without an account.

## User story

As a player, I want the game to remember me on this device without asking me to sign up, so that I can just play.

## Requirements (EARS)

- **IKI-33-R1** (Event-driven) When the application starts with no stored identity, the client shall request one, and the server shall create a player with a random identifier and return a signed token.
- **IKI-33-R2** (Ubiquitous) The client shall keep the token in browser storage and send it as a bearer token on every API call and as the access token when negotiating the hub connection.
- **IKI-33-R3** (Ubiquitous) The server shall take the player identifier only from a valid token, and the hub shall use it as the connection's user identifier.
- **IKI-33-R4** (Ubiquitous) Tokens shall expire 180 days after issue, and the server shall issue a fresh token whenever a valid one is used within 30 days of expiry.
- **IKI-33-R5** (Unwanted behaviour) If a token is missing, expired or invalid, then the server shall respond 401 and the client shall request a new identity.
- **IKI-33-R6** (Ubiquitous) The player record shall hold only the identifier and creation and last-seen times.
- **IKI-33-R7** (Unwanted behaviour) If one network address requests more than 20 new identities in an hour, then the server shall refuse further requests from it for that hour.
- **IKI-33-R8** (Ubiquitous) The token signing key shall be held outside source control and shall be replaceable without invalidating tokens signed by the previous key for 7 days.

## Diagram

```mermaid
sequenceDiagram
  participant C as Vue client
  participant S as Game server
  participant D as NoSQL store
  C->>C: Look for stored token
  alt None stored
    C->>S: POST /api/players
    S->>D: Create player
    S-->>C: Player id and signed token
    C->>C: Store token
  end
  C->>S: GET /api/games/solo with bearer token
  S->>S: Validate token, read player id
  S-->>C: Solo game or 404
  C->>S: Negotiate hub with access token
  S-->>C: Connect here
  C->>S: Open WebSocket with access token
  S->>S: Validate token, connection belongs to that player id
```

## Acceptance criteria

- Given a new browser, when the app is opened, then one player is created and later visits create none (IKI-33-R1).
- Given a request with a tampered token, then it is refused with 401 and the client obtains a new identity (IKI-33-R5).
- Given a hub command, then the acting player is the one in the token even if the payload names another (IKI-33-R3, IKI-25-R1).
- Given a token 160 days old, when it is used, then the response carries a replacement token (IKI-33-R4).
- Given the `players` container, then documents contain no name, address or device details (IKI-33-R6).
- Given the signing key is rotated, then tokens from the old key work for 7 days (IKI-33-R8).

## Notes and open questions

- Clearing browser storage loses the identity, and with it access to the saved solo game. Export (IKI-11) is the backup.
- Display names belong to a room, not to the player record (IKI-17).
- For IKI-33-R8, where the store is Cosmos DB the server makes the signing key itself on its first start and keeps it as one document in the `keys` container (IKI-32). No person handles it and it is in no setting. The key is replaced by raising the setting `Identity:KeyGeneration` by one: the new key signs from then on, the old one still proves its tokens for 7 days, and after that it is dropped. On one machine with the file store the key is a file beside the data, as before.
- Open question: optional sign-in to carry an identity across devices is a possible later epic.
