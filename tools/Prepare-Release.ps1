# Run from any directory. This only edits index.html and version.json locally.
param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[A-Za-z0-9._-]{1,50}$')][string]$Version,
    [ValidateSet('optional','important','mandatory')][string]$Type='optional',
    [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string[]]$Changes
)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$indexPath=Join-Path $root 'index.html'
$versionPath=Join-Path $root 'version.json'
$old=Get-Content -LiteralPath $versionPath -Raw -Encoding UTF8 | ConvertFrom-Json
$build=[long]$old.build+1
$html=[IO.File]::ReadAllText($indexPath)
if($Changes.Count -gt 20 -or @($Changes | Where-Object { $_.Length -gt 500 }).Count -gt 0){throw 'Maximum 20 change notes, 500 characters each.'}
if($html -notmatch '<meta name="sat-build" content="\d+">' -or $html -notmatch '<meta name="sat-version" content="[^"]+">'){throw 'Missing SAT release metadata in index.html.'}
$html=[regex]::Replace($html,'(<meta name="sat-build" content=")\d+("\s*>)',('${1}'+$build+'${2}'))
$html=[regex]::Replace($html,'(<meta name="sat-version" content=")[^"]+("\s*>)',('${1}'+$Version+'${2}'))
$html=[regex]::Replace($html,'((?:href|src)="(?:css|js)/[^"?]+)(?:\?[^" ]*)?"',('${1}?v='+$build+'"'))
$meta=[ordered]@{build=$build;version=$Version;type=$Type;published=(Get-Date -Format 'yyyy-MM-dd');changes=@($Changes)} | ConvertTo-Json -Depth 5
$utf8=New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($indexPath,$html,$utf8)
[IO.File]::WriteAllText($versionPath,$meta+"`n",$utf8)
Write-Host "Prepared $Version (build $build, $Type). Commit and publish index.html, version.json and all changed assets together."
