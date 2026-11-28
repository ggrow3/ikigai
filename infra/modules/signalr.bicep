// Azure SignalR Service in Default mode. Made only when its parameter is turned on, for more than one server
// instance (IKI-31-R15, IKI-15-R13). The server signs in with its identity; keys are turned off.
param env string
param ending string
param location string
param tags object
param identityPrincipalId string
param workspaceId string

resource service 'Microsoft.SignalRService/signalR@2024-03-01' = {
  name: 'sigr-ikigai-${env}-${ending}'
  location: location
  tags: tags
  kind: 'SignalR'
  sku: { name: 'Standard_S1', tier: 'Standard', capacity: 1 }
  properties: {
    features: [{ flag: 'ServiceMode', value: 'Default' }]
    disableLocalAuth: true
    tls: { clientCertEnabled: false }
  }
}

var appServer = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '420fcaa2-552c-430f-98ca-3264be4806c7')
resource mayServe 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(service.id, identityPrincipalId, appServer)
  scope: service
  properties: { principalId: identityPrincipalId, principalType: 'ServicePrincipal', roleDefinitionId: appServer }
}

resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: service
  properties: {
    workspaceId: workspaceId
    logs: [{ categoryGroup: 'allLogs', enabled: true }]
    metrics: [{ category: 'AllMetrics', enabled: true }]
  }
}

output endpoint string = 'https://${service.properties.hostName}'
