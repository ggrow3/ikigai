// Hosts the web client's static files on the Free tier, with a preview address for each pull request (IKI-51-R14).
// The pipeline uploads the files; the app is not tied to a repository here.
param env string
param ending string
param location string
param tags object

resource site 'Microsoft.Web/staticSites@2023-12-01' = {
  name: 'swa-ikigai-${env}-${ending}'
  location: location
  tags: tags
  sku: { name: 'Free', tier: 'Free' }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
  }
}

output name string = site.name
output hostname string = site.properties.defaultHostname
