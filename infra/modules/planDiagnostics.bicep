// Sends the shared plan's measures to one environment's Log Analytics workspace (IKI-31-R5). Each environment adds
// a setting of its own, so the plan reports to both.
param env string
param planName string
param workspaceId string

resource plan 'Microsoft.Web/serverfarms@2023-12-01' existing = {
  name: planName
}

resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-${env}-workspace'
  scope: plan
  properties: {
    workspaceId: workspaceId
    metrics: [{ category: 'AllMetrics', enabled: true }]
  }
}
