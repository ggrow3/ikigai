# Makes the validator's rule tables and the server's rule set document from one rule source file (IKI-50).
# Usage:  .\rules.ps1                  the standard rules: write spec\rules.yaml, validate with Z3, then publish
#         .\rules.ps1 -Check           only say whether the tables and the published document match the source, and
#                                      whether the document was stamped under the base hash of today; no Z3
#         .\rules.ps1 -Source <file>   another rule source: validated in a folder of its own, then published
# A rule set is published only when the validator ends with RESULT: PASSED for its tables, with approved records only.
param([switch]$Check, [string]$Source)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$repo = Split-Path $root -Parent
$standard = Join-Path $repo 'rules\standard.yaml'
if (-not $Source) { $Source = $standard }
$Source = (Resolve-Path $Source).Path
$isStandard = $Source -eq (Resolve-Path $standard).Path
$published = Join-Path $repo 'rules\published'
$web = Join-Path $repo 'web\src\domain\match\standardRules.ts'

dotnet build "$root\src\Ikigai.RuleSets\Ikigai.RuleSets.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the rule set tool failed' }
$fw = ([xml](Get-Content "$root\Directory.Build.props")).Project.PropertyGroup.IkigaiToolsFramework
$tool = "$root\src\Ikigai.RuleSets\bin\Release\$fw\Ikigai.RuleSets.dll"

if ($Check) {
    dotnet $tool check --source $Source --tables "$root\spec\rules.yaml" --out $published --web $web --spec "$root\spec"
    exit $LASTEXITCODE
}

if ($isStandard) {
    # The standard rules are the tables every requirement is checked against.
    dotnet $tool tables --source $Source --out "$root\spec\rules.yaml"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & "$root\validate.ps1" -ApprovedOnly
    if ($LASTEXITCODE -ne 0) { Write-Host 'NOT PUBLISHED: the validator did not pass.'; exit 1 }
    dotnet $tool publish --source $Source --results "$root\out\results.json" --out $published --web $web
    exit $LASTEXITCODE
}

# Another rule set is checked against the same requirements, with its own tables in place of the standard ones.
$earsRoot = if ($env:EARS_HOME) { $env:EARS_HOME } else { Join-Path $root '..\..\ears' }
if (-not (Test-Path "$earsRoot\EarsTranslator.slnx")) { throw "The EARS tools were not found in $earsRoot. Check them out there, or set EARS_HOME to where they are." }
dotnet build "$earsRoot\src\EarsTranslator\EarsTranslator.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the EARS translator failed' }
dotnet build "$earsRoot\src\EarsValidator\EarsValidator.csproj" -c Release -nologo -v q | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'build of the validator failed' }
$earsFw = ([xml](Get-Content "$earsRoot\Directory.Build.props")).Project.PropertyGroup.EarsFramework
$ears = "$earsRoot\src\EarsTranslator\bin\Release\$earsFw\EarsTranslator.dll"
$validator = "$earsRoot\src\EarsValidator\bin\Release\$earsFw\EarsValidator.dll"
$name = [IO.Path]::GetFileNameWithoutExtension($Source)
$work = Join-Path $root "out\rule-sets\$name"
if (Test-Path $work) { Remove-Item $work -Recurse -Force -Confirm:$false }
New-Item -ItemType Directory -Force "$work\spec" | Out-Null
Copy-Item "$root\spec\*" "$work\spec" -Recurse
dotnet $tool tables --source $Source --out "$work\spec\rules.yaml"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
dotnet $validator analyse --ears $ears --specs "$repo\specs" --spec "$work\spec" --out "$work\out" --approved-only true
if ($LASTEXITCODE -ne 0) { Write-Host "NOT PUBLISHED: the validator did not pass for $name. Its report is $work\out\report.md"; exit 1 }
dotnet $tool publish --source $Source --results "$work\out\results.json" --out $published
exit $LASTEXITCODE
