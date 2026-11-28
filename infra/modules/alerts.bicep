// The alerts that watch the server (IKI-27-R4, IKI-27-R10) and the dashboard of its six measures (IKI-27-R9).
// The measures are the ones the server sends under the meter "Ikigai": see server/src/Ikigai.Api/Observability.cs.
param env string
param location string
param tags object
param insightsId string
param actionGroupId string
param webAppId string
param connectionLimit int

var almostFull = connectionLimit * 80 / 100

// The health check fails twice in a row, or thereabouts: over 5 minutes, fewer than 70 percent of the checks
// passed, which is at least two failed (IKI-27-R10).
resource unhealthy 'Microsoft.Insights/metricAlerts@2018-03-01' = {
  name: 'alert-ikigai-${env}-health'
  location: 'global'
  tags: tags
  properties: {
    description: 'The game server is failing its health check.'
    severity: 1
    enabled: true
    scopes: [webAppId]
    evaluationFrequency: 'PT1M'
    windowSize: 'PT5M'
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [
        {
          criterionType: 'StaticThresholdCriterion'
          name: 'health'
          metricName: 'HealthCheckStatus'
          timeAggregation: 'Average'
          operator: 'LessThan'
          threshold: 70
        }
      ]
    }
    actions: [{ actionGroupId: actionGroupId }]
  }
}

// More than 2 percent of commands failed, or could not be saved, over 5 minutes (IKI-27-R10).
resource errors 'Microsoft.Insights/scheduledQueryRules@2022-06-15' = {
  name: 'alert-ikigai-${env}-errors'
  location: location
  tags: tags
  properties: {
    description: 'More than 2 percent of commands failed over 5 minutes.'
    severity: 2
    enabled: true
    scopes: [insightsId]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT5M'
    criteria: {
      allOf: [
        {
          query: '''
            customMetrics
            | where name == "ikigai.commands"
            | extend result = tostring(customDimensions.result)
            | summarize total = sum(valueSum), failed = sumif(valueSum, result in ("Failed", "TryAgain"))
            | extend percentFailed = iff(total == 0, 0.0, 100.0 * failed / total)
          '''
          timeAggregation: 'Maximum'
          metricMeasureColumn: 'percentFailed'
          operator: 'GreaterThan'
          threshold: 2
          failingPeriods: { numberOfEvaluationPeriods: 1, minFailingPeriodsToAlert: 1 }
        }
      ]
    }
    autoMitigate: true
    actions: { actionGroups: [actionGroupId] }
  }
}

// Connections stayed above 80 percent of what one instance of the plan can hold for 5 minutes (IKI-27-R4). This
// is the signal to turn on Azure SignalR Service or to move to a larger plan.
resource nearlyFull 'Microsoft.Insights/scheduledQueryRules@2022-06-15' = {
  name: 'alert-ikigai-${env}-connections'
  location: location
  tags: tags
  properties: {
    description: 'Connections have been above 80 percent of the plan\'s limit for 5 minutes.'
    severity: 2
    enabled: true
    scopes: [insightsId]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT5M'
    criteria: {
      allOf: [
        {
          query: '''
            customMetrics
            | where name == "ikigai.connections"
            | summarize lowest = min(valueMin)
          '''
          timeAggregation: 'Minimum'
          metricMeasureColumn: 'lowest'
          operator: 'GreaterThan'
          threshold: almostFull
          failingPeriods: { numberOfEvaluationPeriods: 1, minFailingPeriodsToAlert: 1 }
        }
      ]
    }
    autoMitigate: true
    actions: { actionGroups: [actionGroupId] }
  }
}

resource dashboard 'Microsoft.Insights/workbooks@2023-06-01' = {
  name: guid(resourceGroup().id, 'ikigai-dashboard')
  location: location
  tags: tags
  kind: 'shared'
  properties: {
    displayName: 'Ikigai ${env}'
    category: 'workbook'
    sourceId: insightsId
    serializedData: loadTextContent('../workbook.json')
  }
}
