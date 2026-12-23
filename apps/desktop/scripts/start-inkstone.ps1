param([switch]$Independent)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..\..'))
if ($env:NVM_HOME) {
    $engines = (Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json).engines.node
    if ($engines -match '^\^(\d+\.\d+\.\d+)') {
        $runtime = Join-Path $env:NVM_HOME "v$($Matches[1])"
        if (Test-Path -LiteralPath (Join-Path $runtime 'pnpm.cmd')) { $env:Path = "$runtime;$env:Path" }
    }
}
$env:DSH_DESKTOP_OPEN_DEVTOOLS = '0'
if ($Independent) { & pnpm.cmd run start:desktop --inkstone }
else { & pnpm.cmd run start:desktop }
exit $LASTEXITCODE
