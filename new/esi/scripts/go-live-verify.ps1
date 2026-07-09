# Smoke-check esi-test OOO go-live (no secrets required).
# Usage: .\scripts\go-live-verify.ps1
#        .\scripts\go-live-verify.ps1 -CoreUrl https://ooo-esi-test.onrender.com

param(
  [string]$AppUrl = "https://esi-test.vercel.app",
  [string]$CoreUrl = "https://ooo-esi-test.onrender.com"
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
if (-not (Test-HttpOk "Esi /api/echo/hosts" "$AppUrl/api/echo/hosts" @(200))) { $allOk = $false }
if (-not (Test-HttpOk "Esi /api/rhino/setup/version" "$AppUrl/api/rhino/setup/version" @(200))) { $allOk = $false }
if (-not (Test-HttpOk "Esi /api/revit/setup/version" "$AppUrl/api/revit/setup/version" @(200, 404))) { $allOk = $false }

Write-Host ""
Write-Host "Manual checks:" -ForegroundColor Yellow
Write-Host "  1. Vercel esi-test env: ESI_OOO_CORE_URL (Render), ESI_RHINO_*, ESI_REVIT_* release URLs"
Write-Host "  2. GitHub: ooo-core-render-deploy, ooo-rhino-plugin-release, ooo-revit-plugin-release"
Write-Host "  3. Supabase test: run 20260618120000_ooo_connect.sql"
Write-Host "  4. Releases: rhino-beta + revit-beta on GitHub"
Write-Host "  5. Test playbook: ooo/docs/echo-hosted-test-playbook.md"
Write-Host ""

if ($allOk) {
  Write-Host "Automated HTTP checks passed." -ForegroundColor Green
} else {
  Write-Host "Some checks failed - see docs/esi-test-ooo-go-live.md" -ForegroundColor Red
  exit 1
}
