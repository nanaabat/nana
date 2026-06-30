# Phase 0 end-to-end demo using ooo-cli (no HTTP API yet).
# Usage: .\scripts\demo-phase0.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$DemoDir = Join-Path $env:TEMP "ooo-demo-phase0"
$ProjectId = "proj_01JYPROJ0001"

Set-Location $Root

Write-Host "OOO Phase 0 Demo"
Write-Host "Project dir: $DemoDir"
Write-Host ""

if (Test-Path $DemoDir) { Remove-Item -Recurse -Force $DemoDir }

cargo run -q -p ooo-cli -- project init --dir $DemoDir --project-id $ProjectId
cargo run -q -p ooo-cli -- submit --project-dir $DemoDir --file examples/bootstrap-record.json
cargo run -q -p ooo-cli -- submit --project-dir $DemoDir --file examples/genesis-record.json
cargo run -q -p ooo-cli -- submit --project-dir $DemoDir --file examples/record-minimal.json

$PreviewPath = Join-Path $DemoDir "preview.html"

Write-Host ""
Write-Host "Configuration at head (full replay + HTML preview):"
cargo run -q -p ooo-cli -- config get --project-dir $DemoDir --visualize $PreviewPath

Write-Host ""
Write-Host "Open preview: $PreviewPath"

Write-Host ""
Write-Host "Identity resolve:"
cargo run -q -p ooo-cli -- identity resolve --project-dir $DemoDir --native-ref "rhino:wall-north-42"

Write-Host ""
Write-Host "Done. Records: $(Get-Content (Join-Path $DemoDir 'records.jsonl') | Measure-Object -Line | Select-Object -ExpandProperty Lines)"
