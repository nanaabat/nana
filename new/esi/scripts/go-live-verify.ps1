# Smoke-check esi-test OOO go-live (no secrets required).
# Usage: .\scripts\go-live-verify.ps1
#        .\scripts\go-live-verify.ps1 -CoreUrl https://ooo-esi-test.tryesi.com

param(
  [string]$AppUrl = "https://esi-test.vercel.app",
  [string]$CoreUrl = "https://ooo-esi-test.tryesi.com"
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
if (-not (Test-HttpOk "Esi /api/illustrator/setup/version" "$AppUrl/api/illustrator/setup/version" @(200))) { $allOk = $false }

function Get-BumpPolicyVersion {
  param([string]$ConstName)
  $policyPath = Join-Path $PSScriptRoot "..\lib\echo\echo-setup-bump-policy.ts"
  $line = Select-String -Path $policyPath -Pattern "export const $ConstName = `"([^`"]+)`"" | Select-Object -First 1
  if ($null -eq $line) { return $null }
  return $line.Matches.Groups[1].Value
}

function Test-LiveJsonVersion {
  param(
    [string]$Label,
    [string]$Url,
    [string]$Expected
  )
  if ([string]::IsNullOrWhiteSpace($Expected)) {
    Write-Host "  SKIP $Label - no expected version in bump policy" -ForegroundColor Yellow
    return $true
  }
  try {
    $json = Invoke-RestMethod -Uri $Url -Method Get -TimeoutSec 20
    $live = [string]$json.version
    if ($live -eq $Expected) {
      Write-Host "  OK   $Label - live $live" -ForegroundColor Green
      return $true
    }
    Write-Host "  FAIL $Label - live $live, expected $Expected" -ForegroundColor Red
    return $false
  } catch {
    Write-Host "  FAIL $Label - $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

$expectedIllustrator = Get-BumpPolicyVersion "ILLUSTRATOR_ECHO_SETUP_VERSION"
$expectedUnified = Get-BumpPolicyVersion "ECHO_SETUP_V2_VERSION"
if (-not (Test-LiveJsonVersion "Illustrator EchoSetup" "$AppUrl/api/illustrator/setup/version" $expectedIllustrator)) { $allOk = $false }
try {
  $hosts = Invoke-RestMethod -Uri "$AppUrl/api/echo/hosts" -Method Get -TimeoutSec 20
  $liveUnified = [string]$hosts.unified_setup.version
  if ($liveUnified -eq $expectedUnified) {
    Write-Host "  OK   Unified EchoSetup v2 - live $liveUnified" -ForegroundColor Green
  } else {
    Write-Host "  FAIL Unified EchoSetup v2 - live $liveUnified, expected $expectedUnified" -ForegroundColor Red
    $allOk = $false
  }
} catch {
  Write-Host "  FAIL Unified EchoSetup v2 - $($_.Exception.Message)" -ForegroundColor Red
  $allOk = $false
}

Write-Host ""
Write-Host "Manual checks:" -ForegroundColor Yellow
Write-Host "  1. Vercel esi-test env: ESI_OOO_CORE_URL (AWS ooo-esi-*.tryesi.com), ESI_RHINO_*, ESI_REVIT_* release URLs"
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
