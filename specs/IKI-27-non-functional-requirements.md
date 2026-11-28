# IKI-27: Non-functional requirements — latency, capacity, cost, observability

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-13 |
| Status | To Do |
| Priority | Medium |
| Story points | 5 |
| Labels | multiplayer, non-functional |
| Component | Game server, Infrastructure |
| Depends on | IKI-15, IKI-31, IKI-32 |

## Summary

Targets for speed, scale, running cost and monitoring, so that the design choices in IKI-15, IKI-31 and IKI-32 can be checked against numbers.

## User story

As the owner of the game, I want it to feel instant, cope with a busy evening and cost very little when idle, so that I can run it without worry.

## Requirements (EARS)

- **IKI-27-R1** (Ubiquitous) The system shall deliver a room event to every connected client in the same region within 300 ms of the command being received, at the 95th percentile.
- **IKI-27-R2** (Ubiquitous) The web application shall become interactive within 2.5 seconds on a mid-range phone over a 4G connection.
- **IKI-27-R3** (Ubiquitous) The system shall support 40 concurrent rooms of 8 players on the starting production configuration without breaching IKI-27-R1.
- **IKI-27-R4** (Event-driven) When concurrent connections exceed 80 percent of the connection limit of the server's App Service plan for 5 minutes, the system shall raise an alert.
- **IKI-27-R5** (Ubiquitous) Each accepted command shall cost no more than one read and one write of a single room document.
- **IKI-27-R6** (Ubiquitous) A room document shall stay under 100 KB for an 8-player match.
- **IKI-27-R7** (Ubiquitous) The monthly cost of the production environment with no players shall stay within the budget agreed in IKI-31, and an Azure budget alert shall fire at 80 percent of it.
- **IKI-27-R8** (Ubiquitous) The server shall record, for each command, its name, room code, duration, result code and request units consumed, and shall not record player text (IKI-25-R10).
- **IKI-27-R9** (Ubiquitous) The system shall publish a dashboard of active rooms, connected players, command rate, error rate, latency and store request units.
- **IKI-27-R10** (Event-driven) When the server error rate exceeds 2 percent over 5 minutes, or the health check fails twice in a row, the system shall raise an alert.
- **IKI-27-R11** (Unwanted behaviour) If the NoSQL store is unavailable, then the server shall refuse commands with a retryable error and clients shall show "Having trouble saving, retrying".

### Capacity sketch

| Quantity | Estimate | Basis |
|---|---|---|
| Connections per room | up to 8 | one per player |
| Commands per player per match | about 60 | slot saves, placements, votes |
| Commands per 8-player match | about 500 | 8 × 60 |
| Room document size | 20 to 60 KB | 8 players, about 110 cards of 80 characters, votes |
| Store operations per match | about 1,000 | one read and one write per command |

## Diagram

```mermaid
flowchart LR
  subgraph Sources
    S["Game server<br/>traces, metrics, logs"]
    Z["Game server hub<br/>connection count"]
    D["Cosmos DB<br/>request units, throttles"]
    W["Static Web App<br/>page timings"]
  end
  AI["Application Insights<br/>Log Analytics workspace"]
  S --> AI
  Z --> AI
  D --> AI
  W --> AI
  AI --> Dash["Dashboard"]
  AI --> Al["Alerts: errors, health, capacity"]
  B["Azure budget"] --> Al
  Al --> O([Owner notified by email])
```

## Acceptance criteria

- Given a load test of 40 rooms of 8 simulated players playing a full match, then 95th percentile event delivery is under 300 ms and no command fails (IKI-27-R1, IKI-27-R3).
- Given a full 8-player match, then the largest stored room document is under 100 KB (IKI-27-R6).
- Given the telemetry for one command, then it shows the fields listed and no player text (IKI-27-R8).
- Given the store is made unavailable in a test environment, then clients show the retry message and recover when it returns (IKI-27-R11).
- Given the dashboard, then each of the six listed measures is visible (IKI-27-R9).

## Notes and open questions

- Capacity numbers are estimates to be replaced with measurements from the load test.
- The budgets are 5 US dollars a month for each environment and 15 for the shared App Service plan (IKI-31-R10), which fit the low-cost setup's expected cost of about 13. Azure prices change, so the cost table in IKI-31 is dated.
- The starting configuration is one server instance on the game's one Basic plan, which holds a limited number of WebSocket connections (350 on the published limits table when this was written). 40 rooms of 8 is 320 connections. The alert in IKI-27-R4 is the signal to turn on Azure SignalR Service (IKI-15-R13) or move to a larger plan.
- How IKI-27-R8 and IKI-27-R9 are met: the server records each hub command as one log entry in the category `Ikigai.Commands`, and sends six measures under the meter `Ikigai`: commands by name and result, command duration, request units, connections, and active rooms. Where Application Insights is set up they go there, and the workbook "Ikigai <env>" made by the templates shows them. A command's duration runs until its events have been sent, so it stands for the delivery time of IKI-27-R1 as seen by the server.
- The alerts of IKI-27-R4 and IKI-27-R10 are made by the templates (IKI-31). "Fails twice in a row" is taken as fewer than 70 percent of health checks passing over 5 minutes, since Azure's metric alerts have no shorter window that holds two checks. The error rate counts commands whose result is `Failed` or `TryAgain`; a command refused for a rule of the game is not an error.
- The health check does not ask the store. A server is not restarted for a fault that is not its own; the error-rate alert reports a store that is down.
- For IKI-27-R11 the server answers a hub command with `TryAgain` (IKI-16) and an API call with 503. The client sends a hub command again after 1, 2 and 4 seconds while showing the message, and then gives up and says the command did not go through. The solo game goes on being saved in the browser and is sent again later (IKI-11-R4).
- First numbers from `dev` on 2026-11-28, from one 3-player match, so they show the order of size and no more. A command took 50 to 150 ms on average by name, and the slowest kinds had a 95th percentile of 300 to 700 ms; the first commands after a start took 2 to 4 seconds. A command that changes the room cost 13 to 17 request units, and one that only reads it 1.3. The six measures and the command records reached Application Insights, and a search of everything logged found no display name, no card text and no token.
- Not yet measured: IKI-27-R1, IKI-27-R2 and IKI-27-R3 need the load test against a deployed environment. IKI-27-R5 and IKI-27-R6 are checked by tests: a full 8-player match with every text at its longest stays under 100 KB.
- Open question: is a single region acceptable, and which one?
