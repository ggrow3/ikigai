// Everything the game runs on in Azure (IKI-31). One deployment at subscription scope makes one environment:
//   az deployment sub create --location <region> --template-file infra/main.bicep --parameters infra/dev.bicepparam
// It also makes the one App Service plan that both environments share, if it is not there yet (IKI-31-R13).
targetScope = 'subscription'

@description('The environment: dev or prod (IKI-31-R3).')
@allowed(['dev', 'prod'])
param env string

@description('The region of every resource. Both environments and the shared plan must be in the same one.')
param location string = deployment().location

@description('The region of the Static Web App. The Free tier is offered in a few regions only.')
@allowed(['westus2', 'centralus', 'eastus2', 'westeurope', 'eastasia'])
param webLocation string = 'westus2'

@description('Turn on Azure SignalR Service, about 48 US dollars a month. Only needed for more than one server instance (IKI-31-R15).')
param signalRService bool = false

@description('How many server instances run. More than one needs signalRService (IKI-15-R14).')
@minValue(1)
param instances int = 1

@description('Where alerts are sent by email. With none, alerts are still raised and shown in the portal.')
param alertEmail string = ''

@description('Create the monthly budgets (IKI-31-R10). Some kinds of subscription do not allow budgets.')
param budgets bool = true

@description('The first day of the month the budgets start in, as yyyy-MM-01. Azure does not let it be changed later.')
param budgetStart string

@description('Raise by one to replace the key that signs player tokens. The old key still works for 7 days (IKI-33-R8).')
param keyGeneration int = 1

@description('Further addresses of the web client that may call the server, such as a custom domain.')
param extraOrigins array = []

@description('How many WebSocket connections one instance of the plan can hold (IKI-27-R4).')
param connectionLimit int = 350

var tags = { app: 'ikigai', env: env }
var sharedTags = { app: 'ikigai', env: 'shared' }
// Names that must be unique in all of Azure get a short ending made from the subscription.
var ending = take(uniqueString(subscription().id, 'ikigai'), 6)

resource sharedGroup 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-ikigai-shared'
  location: location
  tags: sharedTags
}

resource group 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-ikigai-${env}'
  location: location
  tags: tags
}

// The one plan with a fixed monthly charge (IKI-31-R12, IKI-31-R16). Deploying it again changes nothing.
module plan 'modules/plan.bicep' = {
  name: 'ikigai-plan'
  scope: sharedGroup
  params: { location: location, tags: sharedTags, budget: budgets, budgetStart: budgetStart, alertEmail: alertEmail }
}

module identity 'modules/identity.bicep' = {
  name: 'ikigai-${env}-identity'
  scope: group
  params: { env: env, location: location, tags: tags }
}

module monitoring 'modules/monitoring.bicep' = {
  name: 'ikigai-${env}-monitoring'
  scope: group
  params: {
    env: env
    location: location
    tags: tags
    identityPrincipalId: identity.outputs.principalId
    alertEmail: alertEmail
    budget: budgets
    budgetStart: budgetStart
  }
}

module cosmos 'modules/cosmos.bicep' = {
  name: 'ikigai-${env}-cosmos'
  scope: group
  params: {
    env: env
    ending: ending
    location: location
    tags: tags
    identityPrincipalId: identity.outputs.principalId
    workspaceId: monitoring.outputs.workspaceId
  }
}

module web 'modules/staticWebApp.bicep' = {
  name: 'ikigai-${env}-web'
  scope: group
  params: { env: env, ending: ending, location: webLocation, tags: tags }
}

module signalr 'modules/signalr.bicep' = if (signalRService) {
  name: 'ikigai-${env}-signalr'
  scope: group
  params: {
    env: env
    ending: ending
    location: location
    tags: tags
    identityPrincipalId: identity.outputs.principalId
    workspaceId: monitoring.outputs.workspaceId
  }
}

module server 'modules/appService.bicep' = {
  name: 'ikigai-${env}-server'
  scope: group
  params: {
    env: env
    ending: ending
    location: location
    tags: tags
    planId: plan.outputs.planId
    identityId: identity.outputs.id
    identityClientId: identity.outputs.clientId
    workspaceId: monitoring.outputs.workspaceId
    insightsConnection: monitoring.outputs.insightsConnection
    cosmosEndpoint: cosmos.outputs.endpoint
    origins: concat(['https://${web.outputs.hostname}'], extraOrigins)
    signalREndpoint: signalRService ? signalr!.outputs.endpoint : ''
    instances: instances
    keyGeneration: keyGeneration
  }
}

// The alerts that watch the server (IKI-27-R4, IKI-27-R10) and the dashboard (IKI-27-R9).
module watch 'modules/alerts.bicep' = {
  name: 'ikigai-${env}-alerts'
  scope: group
  params: {
    env: env
    location: location
    tags: tags
    insightsId: monitoring.outputs.insightsId
    actionGroupId: monitoring.outputs.actionGroupId
    webAppId: server.outputs.id
    connectionLimit: connectionLimit
  }
}

// The shared plan sends its measures to this environment's workspace too (IKI-31-R5).
module planDiagnostics 'modules/planDiagnostics.bicep' = {
  name: 'ikigai-${env}-plan-diagnostics'
  scope: sharedGroup
  params: { env: env, planName: plan.outputs.planName, workspaceId: monitoring.outputs.workspaceId }
}

output resourceGroup string = group.name
output webAppName string = server.outputs.name
output serverUrl string = 'https://${server.outputs.hostname}'
output staticWebAppName string = web.outputs.name
output webUrl string = 'https://${web.outputs.hostname}'
output cosmosEndpoint string = cosmos.outputs.endpoint
