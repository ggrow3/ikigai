# IKI-31: Azure infrastructure — diagram and how to create it

| Field | Value |
|---|---|
| Type | Story |
| Epic | IKI-29 |
| Status | To Do |
| Priority | Highest |
| Story points | 8 |
| Labels | platform, azure, infrastructure |
| Component | Infrastructure |
| Depends on | IKI-15, IKI-32 |

## Summary

The Azure resources the game runs on, drawn as an infrastructure diagram, and the steps to create them from Bicep templates and a deployment pipeline. The setup is chosen for low cost: one B1 App Service plan of the game's own runs the server, the web client uses the Free tier, connections are held by the server itself, and the only usage-priced resource is the serverless database. The expected monthly cost is about 13 US dollars.

## User story

As the owner of the game, I want to create or rebuild an environment with one command, so that hosting is repeatable and nothing depends on portal clicks.

## Requirements (EARS)

- **IKI-31-R1** (Ubiquitous) All Azure resources shall be defined in Bicep under `infra/` and created only by deploying those templates.
- **IKI-31-R2** (Ubiquitous) The templates shall create, per environment, the resources in the resource table inside one resource group named `rg-ikigai-<env>`, except the App Service plan, which IKI-31-R12 places in a shared group.
- **IKI-31-R3** (Ubiquitous) The templates shall support one environment, `dev`, from one set of modules and one parameter file.
- **IKI-31-R4** (Ubiquitous) The game server shall reach Cosmos DB with a managed identity and role assignments, with no keys or connection strings stored in settings or source.
- **IKI-31-R5** (Ubiquitous) Every resource shall send its diagnostics to the environment's Log Analytics workspace.
- **IKI-31-R6** (Ubiquitous) Every resource shall carry the tags `app=ikigai` and `env=<env>`.
- **IKI-31-R7** (Event-driven) When a pull request changes `infra/`, the pipeline shall run a what-if deployment and post the planned changes on the pull request.
- **IKI-31-R8** (Event-driven) When a change is merged to the main branch, the pipeline shall deploy infrastructure, then the server, then the web client to `dev`.
- **IKI-31-R9** (Ubiquitous) The pipeline shall sign in to Azure with workload identity federation and shall hold no long-lived Azure secret.
- **IKI-31-R10** (Ubiquitous) The templates shall create a monthly budget of 5 US dollars for each environment's resource group and of 15 US dollars for the shared group, each with an alert at 80 percent (IKI-27-R7).
- **IKI-31-R11** (Unwanted behaviour) If a deployment fails its health check after a new server version is deployed, then the pipeline shall deploy the previous server package again and mark the run failed.
- **IKI-31-R12** (Ubiquitous) The templates shall create one Linux App Service plan of size B1 in a resource group named `rg-ikigai-shared`, and shall place the Web App of every environment on that plan.
- **IKI-31-R13** (Event-driven) When the environment is deployed, the templates shall create the shared plan if it does not exist and shall leave it unchanged if it does.
- **IKI-31-R14** (Ubiquitous) The templates shall turn on WebSockets and Always On for the Web App and shall set its instance count to one.
- **IKI-31-R15** (Optional feature) Where the parameter for Azure SignalR Service is turned on, the templates shall create the service in Default mode, grant the managed identity the SignalR App Server role and set the server's configuration to use it (IKI-15-R13).
- **IKI-31-R16** (Ubiquitous) The templates shall create no resource with a fixed monthly charge other than the one shared plan, unless a parameter turns it on.

### Resources

| Resource | Bicep module | Size | Purpose |
|---|---|---|---|
| Static Web App | `staticWebApp.bicep` | Free | Hosts the Vue build, HTTPS, custom domain, pull-request previews (IKI-51) |
| App Service plan, Linux | `plan.bicep` | shared B1 plan | One plan in `rg-ikigai-shared` runs the .NET game server |
| Web App | `appService.bicep` | 1 instance | REST API and SignalR hub holding the client WebSocket connections |
| Azure SignalR Service, Default mode | `signalr.bicep` | off | Only when turned on for scale (IKI-31-R15) |
| Cosmos DB for NoSQL account | `cosmos.bicep` | Serverless | Game data (IKI-32) |
| User-assigned managed identity | `identity.bicep` | — | Server access to Cosmos DB |
| Log Analytics workspace, Application Insights | `monitoring.bicep` | pay as you go | Logs, metrics, alerts (IKI-27) |
| Budget | `monitoring.bicep`, `plan.bicep` | 5 US dollars | Cost alerts; the shared group's budget is 15 US dollars |
| Alert rules and the dashboard | `alerts.bicep` | — | Health, error rate and capacity alerts, and the workbook of IKI-27-R9 |

### Expected monthly cost

List prices read from Azure's public price list on 2026-11-26 for East US; the plan in use is in West US 2, where prices may differ slightly.

| Resource | Price | Low-cost setup | With the scale options turned on |
|---|---|---|---|
| App Service plan, Linux B1 | 0.017 US dollars an hour | 12.41, one plan | 12.41 |
| Static Web App | Free, or 9 a month for Standard | 0 | 9.00 |
| Azure SignalR Service, Standard unit | 1.61 a day | 0, turned off | 48.30 |
| Cosmos DB serverless | 0.25 per million request units | under 1 at low traffic | the same |
| Logs and monitoring | pay as you go, first 5 GB a month free | 0 | 0 to 2 |
| **Total for the game** | | **about 13 to 14** | **about 71 to 73** |

## Diagram

Infrastructure diagram:

```mermaid
flowchart TB
  User(["Player's browser<br/>Vue + TypeScript"])
  subgraph AZ["Azure subscription"]
    subgraph RG["Resource group rg-ikigai-env"]
      SWA["Static Web App<br/>Vue static files"]
      APP["Web App<br/>.NET game server<br/>REST API + MatchHub<br/>holds the WebSockets"]
      ASRS["Azure SignalR Service<br/>off by default"]
      COS[("Cosmos DB for NoSQL<br/>serverless")]
      MI["Managed identity"]
      subgraph MON["Monitoring"]
        LAW["Log Analytics"]
        AI["Application Insights"]
        BUD["Budget and alerts"]
      end
    end
  end
  subgraph OTHER["Resource group rg-ikigai-shared"]
    Plan["App Service plan<br/>Linux B1, in a group of its own"]
  end
  GH["GitHub Actions<br/>federated sign-in"]
  User -- "HTTPS: page and assets" --> SWA
  User -- "HTTPS: /api and negotiate" --> APP
  User -- "WebSocket" --> APP
  APP -- "runs on" --> Plan
  User -. "WebSocket, only when turned on" .-> ASRS
  ASRS -. "server connections" .-> APP
  APP -- "uses" --> MI
  MI -- "data role" --> COS
  APP --> AI
  COS --> LAW
  AI --> LAW
  LAW --> BUD
  GH -. "deploys Bicep, server, web" .-> RG
```

How the infrastructure is created:

```mermaid
flowchart TD
  A["Step 1: One-time: create Azure app registration<br/>with federated credential for the repository"] --> B["Step 2: One-time: grant it Contributor and<br/>Role Based Access Control Administrator on the subscription"]
  B --> C["Step 3: Write Bicep: main.bicep, modules, the dev parameter file"]
  C --> D["Step 4: Pull request: lint and what-if"]
  D --> E{Reviewed?}
  E -- no --> C
  E -- yes --> F["Step 5: Merge: deploy main.bicep to dev at subscription scope"]
  F --> G["Step 6: Bicep creates the shared plan if missing, then resource group, identity,<br/>monitoring, Cosmos DB, Web App on the shared plan, Static Web App, role assignments"]
  G --> H["Step 7: Deploy .NET server package to the Web App"]
  H --> I["Step 8: Build Vue with dev URLs, deploy to Static Web App"]
  I --> J["Step 9: Smoke test: health endpoint, hub negotiate, page loads"]
  J --> K{Pass?}
  K -- no --> R["Restore previous server version, fail the run"]
  K -- yes --> L["Step 10: The run is green"]
```

### Layout of `infra/`

```
infra/
  main.bicep            subscription scope: resource group, then modules
  modules/
    identity.bicep
    monitoring.bicep
    cosmos.bicep        account, database, containers, TTL, data role assignment
    signalr.bicep       only when turned on: service, Default mode, role assignment
    plan.bicep          the one shared B1 plan, in rg-ikigai-shared
    planDiagnostics.bicep   sends the shared plan's measures to one environment's workspace
    appService.bicep    web app on the shared plan, app settings, identity, WebSockets, health check
    staticWebApp.bicep
    alerts.bicep        alert rules and the dashboard
  workbook.json         the dashboard's charts
  smoke.sh              the smoke test of step 9
  dev.bicepparam
  README.md             the one-time setup and the first deployment, step by step
```

### Commands for a first manual deployment

```powershell
az login
```

```powershell
az deployment sub what-if --location <region> --template-file infra/main.bicep --parameters infra/dev.bicepparam
```

```powershell
az deployment sub create --location <region> --template-file infra/main.bicep --parameters infra/dev.bicepparam
```

## Acceptance criteria

- Given an empty subscription and the one-time setup, when the pipeline runs, then the `dev` environment exists and a 3-player match can be played on it (IKI-31-R1, IKI-31-R2, IKI-31-R8).
- Given the deployed Web App's settings, then they contain addresses only, and nothing that lets a caller into Cosmos DB without the managed identity (IKI-31-R4).
- Given the environment deployed, then the subscription holds exactly one App Service plan for the game, in `rg-ikigai-shared`, the Web App runs on it, and no Azure SignalR Service exists (IKI-31-R12, IKI-31-R16).
- Given `dev` deployed twice, then the plan is created by the first deployment and the second reports no change to it (IKI-31-R13).
- Given a change merged to the main branch, when the pipeline has run, then `dev` serves that build and no other environment exists (IKI-31-R3, IKI-31-R8).
- Given the deployed Web App, then WebSockets and Always On are on and it has one instance (IKI-31-R14).
- Given the SignalR parameter turned on, when the templates are deployed, then the service exists and a match can be played with two server instances (IKI-31-R15).
- Given the templates are deployed twice with no changes, then the second what-if reports no changes (IKI-31-R1).
- Given a pull request that changes a module, then the planned changes appear as a comment (IKI-31-R7).
- Given the repository's secrets, then there is no Azure client secret or publish profile (IKI-31-R9).
- Given a server release that fails its health check, then the previous version is serving again and the run is red (IKI-31-R11).
- Given every resource in the group, then it has both tags and a diagnostic setting (IKI-31-R5, IKI-31-R6).

## Notes and open questions

- This is the low-cost setup chosen on 2026-11-26. It costs about 13 US dollars a month, nearly all of it the one B1 plan, against about 71 with a Standard Static Web App and a Standard SignalR unit as well. An earlier version of this ticket shared an App Service plan that already existed in the subscription; those plans have since been removed or moved to the Free tier, whose limit of 5 WebSocket connections is too small for a match.
- A Web App can use a plan in another resource group only if both are in the same subscription and region, so the environment and the shared group are created in one region.
- Decided on 2026-11-28: the game has one environment, `dev`, and no `prod`. The pipeline deploys to `dev` on every merge to main, with no approval step, and `infra/prod.bicepparam` was removed. Players use `dev`. The plan stays in `rg-ikigai-shared`, where it was first made. A second environment would need its parameter file, its job in the pipeline with an approval, and its own sign-in for the pipeline.
- A Basic plan has no deployment slots, so a failed release is undone by deploying the previous package again (IKI-31-R11), which takes longer than a slot swap.
- The Free Static Web App tier allows a small number of preview environments at one time (3 when this was written), which limits how many pull requests can have a preview at once (IKI-51-R14).
- The one setting that is called a connection string is the address telemetry is sent to. Application Insights is made with key sign-in turned off, so the key inside that address lets nobody in; the server signs in with its managed identity to send. Cosmos DB and, where it is on, Azure SignalR Service have their keys turned off too.
- The key that signs player tokens is not a setting. The server makes it and keeps it in the store (IKI-33-R8), so no person and no pipeline ever handles it.
- For IKI-31-R5, two things are left out on purpose. The Web App's log of HTTP requests is not collected, because a browser has to put the player's token in the address of its calls to the hub (IKI-33-R2). And a Static Web App on the Free tier has no diagnostics to send.
- For IKI-31-R9 the pipeline keeps three identifiers as repository variables and no Azure secret. It reads the Static Web App's upload token from Azure each time it needs it. The Web App accepts no publish password.
- For IKI-31-R11 the health endpoint says which build is serving. The pipeline notes it before deploying, and if the smoke test fails it fetches that build's package from the run that made it and deploys it again. Packages are kept for 90 days.
- The smoke test tries to make a new identity up to 3 times, 10 seconds apart. On 2026-11-29 one deployment was put back because that call gave no token straight after the server restarted, though the build was sound: the next run of the same build passed. The health check already waited; the identity check did not.
- Names that must be unique in all of Azure end in six characters made from the subscription, for example `app-ikigai-dev-mgmjk6`.
- The budgets need a start date that Azure does not let change, so it is a parameter. Some kinds of subscription do not allow budgets; the parameter `budgets` turns them off.
- The alert email address is not kept in the repository. It is read from the environment variable `IKIGAI_ALERT_EMAIL` when deploying.
- State on 2026-11-28: `dev` was created from the templates in West US 2, the server and the web client were deployed by hand as `infra/README.md` says, the smoke test passed, and a 3-player match was played on it. Still open then: `prod` was not created, the pipeline files had never run because the repository had no remote, and the acceptance criteria about two deployments, the SignalR parameter, what-if comments and roll-back have not been tried.
- Seen on `dev`: the server takes 100 to 210 seconds from the container starting to its first answer. And once, about 10 minutes after a deployment, the Web App was moved to another worker with nothing logged by the server; it did not answer for about 8 minutes. The match and the players were kept, since both are in the store. The cause is not known.
- Open question: region and custom domain name. The templates take the region from the deployment and were tried with West US 2.
- Settled on 2026-11-28: `dev` is kept, as the one environment (see above).
