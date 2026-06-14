# Deploy Esi web to Vercel (esi-test or esi-main).
# Prereqs: npx vercel login  OR  $env:VERCEL_TOKEN set
# First time: from new/esi run  npx vercel link  and pick esi-test / esi-main

param(
  [ValidateSet("test", "main")]
  [string]$Env = "main"
)

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

$project = if ($Env -eq "test") { "esi-test" } else { "esi-main" }
Write-Host "[deploy-web] Target: $project ($Env)"

if (-not $env:VERCEL_TOKEN) {
  Write-Host "[deploy-web] No VERCEL_TOKEN — using local Vercel login session."
  Write-Host "[deploy-web] If deploy fails, run: npx vercel login"
}

# Production deploy; build uses Vercel project env (NEXT_PUBLIC_* set in dashboard).
npx vercel deploy --prod --yes

Write-Host "[deploy-web] Done. Verify:"
if ($Env -eq "test") {
  Write-Host "  https://esi-test.vercel.app/api/ooo/session (401/200, not 404)"
  Write-Host "  https://esi-test.vercel.app/studio"
} else {
  Write-Host "  https://esi-main.vercel.app/api/ooo/session (401/200, not 404)"
  Write-Host "  https://esi-main.vercel.app/studio"
}
