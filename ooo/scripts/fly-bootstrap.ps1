# One-time Fly bootstrap for ooo-esi-test (local).
# CI: .github/workflows/ooo-core-fly-deploy.yml (workflow_dispatch or push to staging/main under ooo/)
# Prereq: flyctl auth login  OR  $env:FLY_API_TOKEN set
# Usage:  .\scripts\fly-bootstrap.ps1

$ErrorActionPreference = "Stop"
$App = "ooo-esi-test"
$Region = "iad"
$Volume = "ooo_data"

Set-Location (Join-Path $PSScriptRoot "..")

if (-not (Get-Command flyctl -ErrorAction SilentlyContinue)) {
  Write-Error "flyctl not found. Run: winget install Fly-io.flyctl"
}

$apps = flyctl apps list --json | ConvertFrom-Json
if (-not ($apps | Where-Object { $_.Name -eq $App })) {
  Write-Host "[fly] Creating app $App"
  flyctl apps create $App --org personal
}

$vols = flyctl volumes list -a $App --json | ConvertFrom-Json
if (-not ($vols | Where-Object { $_.Name -eq $Volume })) {
  Write-Host "[fly] Creating volume $Volume in $Region"
  flyctl volumes create $Volume --size 1 --region $Region -a $App --yes
}

Write-Host "[fly] Deploying…"
flyctl deploy -a $App --remote-only --ha=false

Write-Host "[fly] Health:"
curl.exe -sS "https://${App}.fly.dev/health"
Write-Host ""
Write-Host "[fly] Set on Vercel esi-test:"
Write-Host "  ESI_OOO_CORE_URL=https://${App}.fly.dev"
Write-Host "  NEXT_PUBLIC_ESI_OOO_CORE_URL=https://${App}.fly.dev"
