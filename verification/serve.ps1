# Builds the EARS tools and starts their web page for the Ikigai specifications, with buttons that run the
# sentence check, the translation and the Z3 validation.
# Usage:  .\serve.ps1            then open http://127.0.0.1:5174/
#         .\serve.ps1 -Port 5180
param([int]$Port = 5174)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
# The translator and the validator belong to a separate project with its own repository. It is looked for in the
# folder named by the environment variable EARS_HOME, or else in a folder named ears beside this repository.
$earsRoot = if ($env:EARS_HOME) { $env:EARS_HOME } else { Join-Path $root '..\..\ears' }
if (-not (Test-Path "$earsRoot\EarsTranslator.slnx")) { throw "The EARS tools were not found in $earsRoot. Check them out there, or set EARS_HOME to where they are." }
# Building the server also builds the translator and the validator it runs.
dotnet build "$earsRoot\src\EarsWeb\EarsWeb.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the EARS web server failed' }
$earsFw = ([xml](Get-Content "$earsRoot\Directory.Build.props")).Project.PropertyGroup.EarsFramework
dotnet "$earsRoot\src\EarsWeb\bin\Release\$earsFw\EarsWeb.dll" --specs "$root\..\specs" --spec "$root\spec" --out "$root\out" --port $Port
exit $LASTEXITCODE
