// The one Linux App Service plan of size B1, in rg-ikigai-shared. The Web App of every environment runs on it
// (IKI-31-R12). It is the only resource with a fixed monthly charge (IKI-31-R16).
param location string
param tags object
param budget bool
param budgetStart string
param alertEmail string

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-ikigai'
  location: location
  tags: tags
  kind: 'linux'
  sku: { name: 'B1', tier: 'Basic', capacity: 1 }
  properties: { reserved: true }
}

// 15 US dollars a month for the shared group, with an alert at 80 percent (IKI-31-R10).
resource monthly 'Microsoft.Consumption/budgets@2023-11-01' = if (budget) {
  name: 'budget-ikigai-shared'
  properties: {
    category: 'Cost'
    amount: 15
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
      }
    }
  }
}

output planId string = plan.id
output planName string = plan.name
