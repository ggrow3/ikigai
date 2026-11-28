// The NoSQL store (IKI-32): one serverless Cosmos DB account, the database `ikigai` and its containers. The game
// server reaches it with its identity and a data role; keys are turned off (IKI-31-R4).
param env string
param ending string
param location string
param tags object
param identityPrincipalId string
param workspaceId string

// Each container, its partition key and how long a document lives after its last write, in seconds (IKI-32-R2).
// -1 means a document lives until it is deleted, unless it carries a `ttl` of its own.
var containers = [
  { name: 'players', key: '/id', life: 180 * 24 * 60 * 60 }
  { name: 'soloGames', key: '/playerId', life: 180 * 24 * 60 * 60 }
  { name: 'rooms', key: '/roomCode', life: 24 * 60 * 60 }
  { name: 'keys', key: '/id', life: -1 }
]

resource account 'Microsoft.DocumentDB/databaseAccounts@2024-05-15' = {
  name: 'cosmos-ikigai-${env}-${ending}'
  location: location
  tags: tags
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    capabilities: [{ name: 'EnableServerless' }]
    locations: [{ locationName: location, failoverPriority: 0 }]
    consistencyPolicy: { defaultConsistencyLevel: 'Session' }
    disableLocalAuth: true
    minimalTlsVersion: 'Tls12'
    publicNetworkAccess: 'Enabled'
  }
}

resource database 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-05-15' = {
  parent: account
  name: 'ikigai'
  properties: { resource: { id: 'ikigai' } }
}

resource container 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = [for item in containers: {
  parent: database
  name: item.name
  properties: {
    resource: {
      id: item.name
      partitionKey: { paths: [item.key], kind: 'Hash' }
      defaultTtl: item.life
      // Every read and write is by id, so nothing else is indexed: no card text, no player name (IKI-32-R10).
      indexingPolicy: { indexingMode: 'consistent', automatic: true, includedPaths: [], excludedPaths: [{ path: '/*' }] }
    }
  }
}]

// The built-in role that may read and write documents, and nothing else.
resource dataRole 'Microsoft.DocumentDB/databaseAccounts/sqlRoleDefinitions@2024-05-15' existing = {
  parent: account
  name: '00000000-0000-0000-0000-000000000002'
}

resource mayUseData 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-05-15' = {
  parent: account
  name: guid(account.id, identityPrincipalId, 'data')
  properties: { principalId: identityPrincipalId, roleDefinitionId: dataRole.id, scope: account.id }
}

resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: account
  properties: {
    workspaceId: workspaceId
    logAnalyticsDestinationType: 'Dedicated'
    // Requests are logged with their cost and status. A request log holds no document.
    logs: [
      { category: 'DataPlaneRequests', enabled: true }
      { category: 'PartitionKeyRUConsumption', enabled: true }
      { category: 'ControlPlaneRequests', enabled: true }
    ]
    metrics: [{ category: 'Requests', enabled: true }]
  }
}

output endpoint string = account.properties.documentEndpoint
output name string = account.name
