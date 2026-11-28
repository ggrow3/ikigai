# Creating the game's Azure resources

Everything the game runs on is made from the Bicep templates in this folder (IKI-31). Nothing is made by hand in
the portal. The low-cost setup is about 13 US dollars a month, nearly all of it the one shared App Service plan.

You need the Azure CLI, signed in (`az login`) to the subscription the game is to live in, with the roles Owner,
or Contributor together with Role Based Access Control Administrator.

## What gets made

There is one environment, `dev`. In the resource group `rg-ikigai-<env>`:

| Resource | Name | Notes |
|---|---|---|
| Static Web App, Free | `swa-ikigai-<env>-<ending>` | The web client, and the pull-request previews |
| Web App | `app-ikigai-<env>-<ending>` | The game server, on the shared plan |
| Cosmos DB, serverless | `cosmos-ikigai-<env>-<ending>` | Database `ikigai`, containers `players`, `soloGames`, `rooms`, `keys` |
| Managed identity | `id-ikigai-<env>` | How the server signs in to the store and to monitoring |
| Log Analytics, Application Insights | `log-ikigai-<env>`, `appi-ikigai-<env>` | Logs and measures |
| Alerts, action group, workbook, budget | `alert-ikigai-<env>-...` | Health, error rate, capacity, 5 US dollars a month |

And once, in `rg-ikigai-shared`: the App Service plan `plan-ikigai` (Linux, B1) and a budget of 15 US dollars.

## The first deployment, by hand

1. See what would be made. This changes nothing.

       az deployment sub what-if --location westus2 --template-file infra/main.bicep --parameters infra/dev.bicepparam

2. To have alerts sent by email, say where. The address is not kept in the repository.

       $env:IKIGAI_ALERT_EMAIL = '<your address>'

3. Check `budgetStart` in `infra/dev.bicepparam`: it must be the first day of the current month.

4. Make the environment. It takes about 10 minutes, most of it Cosmos DB.

       az deployment sub create --name ikigai-dev --location westus2 --template-file infra/main.bicep --parameters infra/dev.bicepparam

   The outputs at the end give the names and addresses used below: `webAppName`, `serverUrl`, `staticWebAppName`,
   `webUrl`.

5. Deploy the server.

       dotnet publish server/src/Ikigai.Api --configuration Release --output publish
       tar -a -c -f server.zip -C publish .
       az webapp deploy --resource-group rg-ikigai-dev --name <webAppName> --src-path server.zip --type zip

   Use `tar` for the package, not `Compress-Archive`: Windows PowerShell 5.1 writes folder names in a way the
   Linux Web App cannot unpack.

6. Build the web client for that server and upload it. The upload uses the Static Web Apps CLI.

       $env:VITE_API_BASE_URL = '<serverUrl>'; $env:VITE_HUB_BASE_URL = '<serverUrl>'
       npm run build:public --prefix web
       $token = az staticwebapp secrets list --name <staticWebAppName> --resource-group rg-ikigai-dev --query properties.apiKey --output tsv
       npx @azure/static-web-apps-cli deploy web/dist --deployment-token $token --env production

7. Run the smoke test. It must end with `SMOKE: PASSED`.

       bash infra/smoke.sh <serverUrl> <webUrl>

8. Open `<webUrl>/play` in three browser windows and play a match.

## The pipeline

The files in `.github/workflows/` do the same on every merge to main, to `dev`.
They need this once:

1. An app registration with a federated credential for the repository's `dev` environment. Its subject must be
   exactly what GitHub presents, which holds the id numbers of the owner and the repository:
   `repo:<owner>@<owner id>/<repository>@<repository id>:environment:dev`. A failed sign-in prints it. The what-if and
   preview workflows of a pull request run in the `dev` environment too, so they sign in with the same credential.
2. For that app: the roles Contributor and Role Based Access Control Administrator on the subscription.
3. In the GitHub repository, the variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` and
   `AZURE_LOCATION`, and the environment `dev`. Optionally the secret
   `ALERT_EMAIL`. No Azure client secret and no publish profile is stored (IKI-31-R9).

## Later

- **Replace the key that signs player tokens**: raise `keyGeneration` by one in the parameter file and deploy.
  Tokens of the old key go on working for 7 days (IKI-33-R8).
- **More than one server instance**: set `signalRService = true` and `instances`. Read the note in IKI-15 first:
  one part of the server is not ready for two instances.
- **Try the Cosmos DB store from a developer's machine**: give yourself the data role on the account, then

      $env:IKIGAI_COSMOS_ENDPOINT = '<cosmosEndpoint>'
      dotnet test server/Ikigai.slnx --filter CosmosStoreTests

  The tests use a database of their own, `ikigai-tests`, which must exist with the four containers.
- **Remove an environment**: delete its resource group. The shared plan stays while the other environment uses it.
