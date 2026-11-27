# Builds the EARS translator and the Z3 validator, and validates the Ikigai specifications.
# Usage:  .\validate.ps1            (drafts included, result is provisional)
#         .\validate.ps1 -ApprovedOnly
param([switch]$ApprovedOnly)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
# The translator and the validator belong to a separate project with its own repository. It is looked for in the
# folder named by the environment variable EARS_HOME, or else in a folder named ears beside this repository.
$earsRoot = if ($env:EARS_HOME) { $env:EARS_HOME } else { Join-Path $root '..\..\ears' }
if (-not (Test-Path "$earsRoot\EarsTranslator.slnx")) { throw "The EARS tools were not found in $earsRoot. Check them out there, or set EARS_HOME to where they are." }
# Ikigai only runs the two programs it builds.
dotnet build "$earsRoot\src\EarsTranslator\EarsTranslator.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the EARS translator failed' }
dotnet build "$earsRoot\src\EarsValidator\EarsValidator.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the validator failed' }
$earsFw = ([xml](Get-Content "$earsRoot\Directory.Build.props")).Project.PropertyGroup.EarsFramework
$ears = "$earsRoot\src\EarsTranslator\bin\Release\$earsFw\EarsTranslator.dll"
$validator = "$earsRoot\src\EarsValidator\bin\Release\$earsFw\EarsValidator.dll"
$extra = @()
if ($ApprovedOnly) { $extra = @('--approved-only', 'true') }
dotnet $validator analyse --ears $ears --specs "$root\..\specs" --spec "$root\spec" --out "$root\out" @extra
exit $LASTEXITCODE
