// The identity the game server signs in with: to Cosmos DB, to Application Insights and, where it is turned on, to
// Azure SignalR Service. No key or connection string is needed anywhere (IKI-31-R4).
param env string
param location string
param tags object

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-ikigai-${env}'
  location: location
  tags: tags
}

output id string = identity.id
output principalId string = identity.properties.principalId
output clientId string = identity.properties.clientId
