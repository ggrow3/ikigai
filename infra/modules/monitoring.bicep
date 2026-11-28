// Logs and measures of one environment (IKI-27, IKI-31-R5): a Log Analytics workspace, Application Insights on top
// of it, where alerts are sent, and the environment's budget (IKI-31-R10).
param env string
param location string
param tags object
param identityPrincipalId string
param alertEmail string
param budget bool
param budgetStart string

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-ikigai-${env}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    // A stop, so that a fault that writes logs without end cannot run up a bill.
    workspaceCapping: { dailyQuotaGb: 1 }
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-ikigai-${env}'
  location: location
  tags: tags
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: workspace.id
    // Only a signed-in identity may send telemetry: the key in the connection string alone lets nobody in.
    DisableLocalAuth: true
  }
}

// The server's identity may send telemetry.
var metricsPublisher = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '3913510d-42f4-4e42-8a64-420c390055eb')
resource maySend 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(insights.id, identityPrincipalId, metricsPublisher)
  scope: insights
  properties: { principalId: identityPrincipalId, principalType: 'ServicePrincipal', roleDefinitionId: metricsPublisher }
}

resource owner 'Microsoft.Insights/actionGroups@2023-01-01' = {
  name: 'ag-ikigai-${env}'
  location: 'global'
  tags: tags
  properties: {
    groupShortName: 'ikigai-${env}'
    enabled: true
    emailReceivers: empty(alertEmail) ? [] : [{ name: 'owner', emailAddress: alertEmail, useCommonAlertSchema: true }]
  }
}

// 5 US dollars a month for the environment's own group, with an alert at 80 percent (IKI-31-R10, IKI-27-R7).
resource monthly 'Microsoft.Consumption/budgets@2023-11-01' = if (budget) {
  name: 'budget-ikigai-${env}'
  properties: {
    category: 'Cost'
    amount: 5
    timeGrain: 'Monthly'
    timePeriod: { startDate: budgetStart }
    notifications: {
      at80Percent: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        threshold: 80
        thresholdType: 'Actual'
        contactRoles: ['Owner']
        contactEmails: empty(alertEmail) ? [] : [alertEmail]
        contactGroups: [owner.id]
      }
    }
  }
}

output workspaceId string = workspace.id
output insightsId string = insights.id
output insightsConnection string = insights.properties.ConnectionString
output actionGroupId string = owner.id
