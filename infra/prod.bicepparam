// The prod environment (IKI-31-R3).
//   az deployment sub what-if --location westus2 --template-file infra/main.bicep --parameters infra/prod.bicepparam
//   az deployment sub create  --location westus2 --template-file infra/main.bicep --parameters infra/prod.bicepparam
using './main.bicep'

param env = 'prod'

// The email address alerts go to is not kept in the repository. Set the environment variable before deploying:
//   $env:IKIGAI_ALERT_EMAIL = '<address>'
// With none set, alerts are still raised and shown in the portal, and budget alerts go to the subscription's owners.
param alertEmail = readEnvironmentVariable('IKIGAI_ALERT_EMAIL', '')

// The first day of the month in which the environment is first deployed. Azure does not let it be changed later.
param budgetStart = '2026-11-01'

// Off: one server instance holds every connection itself, which costs nothing more (IKI-15-R8).
param signalRService = false
param instances = 1

// Raise by one to replace the key that signs player tokens (IKI-33-R8).
param keyGeneration = 1
