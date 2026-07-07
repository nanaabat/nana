# Smoke-check esi-test OOO go-live (no secrets required).
# Usage: .\scripts\go-live-verify.ps1
# Expect 401 on /api/ooo/session and 200 on /get-ooo after production redeploy.

param(
  [string]$AppUrl = "https://esi-test.vercel.app",
  [string]$CoreUrl = "https://ooo-esi-test.fly.dev"
)

$ErrorActionPreference = "Continue"
Write-Host "[go-live] esi-test OOO verification" -ForegroundColor Cyan
Write-Host ""

function Test-HttpOk {
  param(
    [string]$Label,
    [string]$Url,
    [int[]]$OkCodes
  )
  $code = 0
  try {
    $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -MaximumRedirection 0 -ErrorAction Stop
    $code = [int]$resp.StatusCode
  } catch {
    if ($null -ne $_.Exception.Response) {
      $code = [int]$_.Exception.Response.StatusCode
    } else {
      Write-Host "  FAIL $Label - $($_.Exception.Message)" -ForegroundColor Red
      return $false
    }
  }
  if ($OkCodes -contains $code) {
    Write-Host "  OK   $Label - HTTP $code" -ForegroundColor Green
    return $true
  }
  Write-Host "  FAIL $Label - HTTP $code (expected $($OkCodes -join '/'))" -ForegroundColor Red
  return $false
}

$allOk = $true
if (-not (Test-HttpOk "OOO Core /health" "$CoreUrl/health" @(200))) { $allOk = $false }
if (-not (Test-HttpOk "Esi /api/ooo/session" "$AppUrl/api/ooo/session" @(401, 403))) { $allOk = $false }
if (-not (Test-HttpOk "Esi /get-ooo" "$AppUrl/get-ooo" @(200, 307))) { $allOk = $false }
if (-not (Test-HttpOk "Esi /echo" "$AppUrl/echo" @(200, 307))) { $allOk = $false }
if (-not (Test-HttpOk "Esi /api/echo/status" "$AppUrl/api/echo/status" @(401, 403))) { $allOk = $false }

Write-Host ""
Write-Host "Manual checks:" -ForegroundColor Yellow
Write-Host "  1. Vercel esi-test env: ESI_OOO_CORE_URL, ESI_RHINO_PLUGIN_RELEASE_BASE_URL, ESI_BETA_REQUIRE_SUBSCRIPTION=1"
Write-Host "  2. GitHub secrets: FLY_API_TOKEN, VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID_ESI_TEST"
Write-Host "  3. Supabase test: run 20260618120000_ooo_connect.sql"
Write-Host "  4. Rhino release: https://github.com/nanaabat/nana/releases/tag/rhino-beta"
Write-Host ""

if ($allOk) {
  Write-Host "Automated HTTP checks passed." -ForegroundColor Green
} else {
  Write-Host "Some checks failed - see docs/esi-test-ooo-go-live.md" -ForegroundColor Red
  exit 1
}
