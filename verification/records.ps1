# Writes spec\requirements.yaml from spec\logic.yaml and the sentences in the tickets.
# Run it after changing logic.yaml, or after rewording a formalised sentence in a ticket.
# A record keeps its status only while its sentence and its logic are unchanged; otherwise it goes back to draft.
# Usage:  .\records.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
dotnet build "$root\src\Ikigai.Records\Ikigai.Records.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the records tool failed' }
$fw = ([xml](Get-Content "$root\Directory.Build.props")).Project.PropertyGroup.IkigaiToolsFramework
dotnet "$root\src\Ikigai.Records\bin\Release\$fw\Ikigai.Records.dll" --specs "$root\..\specs" --logic "$root\spec\logic.yaml" --out "$root\spec\requirements.yaml"
exit $LASTEXITCODE
