#!/usr/bin/env pwsh
# Sync Render OOO Core URL + auth secret to Vercel esi-test (local — no GitHub Actions).
#
# Prereq: valid VERCEL_TOKEN (Vercel → Account → Tokens → create)
# Usage:
#   $env:VERCEL_TOKEN = "your_token"
#   .\scripts\sync-render-to-vercel.ps1

$ErrorActionPreference = "Stop"
$EsiRoot = Split-Path $PSScriptRoot -Parent

function Read-DotEnv($path) {
  $map = @{}
  if (-not (Test-Path $path)) { return $map }
  Get-Content $path | ForEach-Object {
    if ($_ -match '^\s*#' -or $_ -notmatch '=') { return }
    $i = $_.IndexOf('=')
    $k = $_.Substring(0, $i).Trim()
    $v = $_.Substring($i + 1).Trim().Trim('"')
    $map[$k] = $v
  }
  return $map
}

$test = Read-DotEnv (Join-Path $EsiRoot ".env.test.local")
$render = Read-DotEnv (Join-Path $EsiRoot ".env.render.local")
$meta = Get-Content (Join-Path $EsiRoot "vercel-esi-test.project.json") | ConvertFrom-Json

$token = $env:VERCEL_TOKEN
if (-not $token) {
  Write-Error "Set VERCEL_TOKEN (Vercel → Account Settings → Tokens)"
}

$orgId = $env:VERCEL_ORG_ID
if (-not $orgId) {
  $proj = Invoke-RestMethod -Uri "https://api.vercel.com/v9/projects/$($meta.projectId)" `
    -Headers @{ Authorization = "Bearer $token" }
  $orgId = $proj.accountId
}

$authSecret = $render["OOO_CORE_AUTH_SECRET"]
if (-not $authSecret) {
  $authSecret = $render.Values | Select-Object -First 1
}
if (-not $authSecret) {
  Write-Error "Missing OOO_CORE_AUTH_SECRET in new/esi/.env.render.local"
}

$oooUrl = $env:ESI_TEST_OOO_CORE_URL
if (-not $oooUrl) { $oooUrl = "https://ooo-esi-test.onrender.com" }

$env:VERCEL_ORG_ID = $orgId
$env:VERCEL_PROJECT_ID = $meta.projectId
$env:VERCEL_TOKEN = $token
$env:NEXT_PUBLIC_APP_URL = $test["NEXT_PUBLIC_APP_URL"]
$env:NEXT_PUBLIC_SUPABASE_URL = $test["NEXT_PUBLIC_SUPABASE_URL"]
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = $test["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
$env:SUPABASE_SERVICE_ROLE_KEY = $test["SUPABASE_SERVICE_ROLE_KEY"]
$env:NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = $test["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"]
$env:STRIPE_SECRET_KEY = $test["STRIPE_SECRET_KEY"]
$env:STRIPE_PRICE_BETA_MONTHLY = $test["STRIPE_PRICE_BETA_MONTHLY"]
$env:STRIPE_WEBHOOK_SECRET = $test["STRIPE_WEBHOOK_SECRET"]
$env:ESI_BETA_REQUIRE_SUBSCRIPTION = $test["ESI_BETA_REQUIRE_SUBSCRIPTION"]
$env:ESI_PRICE_BUFFER_PERCENT = $test["ESI_PRICE_BUFFER_PERCENT"]
$env:ESI_ADMIN_EMAILS = $test["ESI_ADMIN_EMAILS"]
$env:ESI_OOO_CORE_URL = $oooUrl
$env:NEXT_PUBLIC_ESI_OOO_CORE_URL = $oooUrl
$env:OOO_CORE_AUTH_SECRET = $authSecret

Push-Location $EsiRoot
node scripts/sync-esi-test-vercel-env.mjs
Pop-Location

Write-Host ""
Write-Host "Next: Vercel → esi-test → Deployments → Redeploy latest (Production)" -ForegroundColor Cyan
Write-Host "Or: npx vercel deploy --prod (from repo root with linked project)" -ForegroundColor Cyan
