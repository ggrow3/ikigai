// The game server: a Web App on the shared plan, with WebSockets and Always On turned on (IKI-31-R14). Its settings
// hold addresses only, never a key or a connection string to the store (IKI-31-R4).
param env string
param ending string
param location string
param tags object
param planId string
param identityId string
param identityClientId string
param workspaceId string
param insightsConnection string
param cosmosEndpoint string
param origins array
param signalREndpoint string
param instances int
param keyGeneration int

var corsSettings = [for (origin, index) in origins: { name: 'Cors__Origins__${index}', value: origin }]

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-ikigai-${env}-${ending}'
  location: location
  tags: tags
  kind: 'app,linux'
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identityId}': {} } }
  properties: {
    serverFarmId: planId
    httpsOnly: true
    clientAffinityEnabled: false
    siteConfig: {
      linuxFxVersion: 'DOTNETCORE|10.0'
      alwaysOn: true
      webSocketsEnabled: true
      http20Enabled: true
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      healthCheckPath: '/api/health'
      appSettings: concat([
        { name: 'ASPNETCORE_ENVIRONMENT', value: 'Production' }
        // Which identity the server signs in with, where it has more than one.
        { name: 'AZURE_CLIENT_ID', value: identityClientId }
        { name: 'Store__Kind', value: 'cosmos' }
        { name: 'Store__Endpoint', value: cosmosEndpoint }
        { name: 'Store__Database', value: 'ikigai' }
        { name: 'Server__Instances', value: string(instances) }
        { name: 'Server__BehindProxy', value: 'true' }
        { name: 'SignalR__Endpoint', value: signalREndpoint }
        { name: 'Identity__KeyGeneration', value: string(keyGeneration) }
        // The address telemetry is sent to. The server signs in to send it; the key inside lets nobody in.
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: insightsConnection }
        { name: 'SCM_DO_BUILD_DURING_DEPLOYMENT', value: 'false' }
      ], corsSettings)
    }
  }
}

// The server is deployed by a signed-in identity only: no publish profile, no password (IKI-31-R9).
resource noFtpPassword 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2023-12-01' = {
  parent: app
  name: 'ftp'
  properties: { allow: false }
}

resource noDeployPassword 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2023-12-01' = {
  parent: app
  name: 'scm'
  properties: { allow: false }
}

resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: app
  properties: {
    workspaceId: workspaceId
    // The log of HTTP requests is left out on purpose: a browser has to put the player's token in the address of
    // its calls to the hub (IKI-33-R2), and that log would keep it.
    logs: [
      { category: 'AppServiceConsoleLogs', enabled: true }
      { category: 'AppServiceAppLogs', enabled: true }
      { category: 'AppServicePlatformLogs', enabled: true }
    ]
    metrics: [{ category: 'AllMetrics', enabled: true }]
  }
}

output id string = app.id
output name string = app.name
output hostname string = app.properties.defaultHostName
