# Apply ooo_connect migration to Supabase TEST project.
# Requires: Supabase CLI logged in and project linked, OR use SQL Editor (recommended).
#
# Option A (recommended): opens migration path for copy-paste into Supabase SQL Editor
# Option B: supabase db push (if linked)

param(
  [switch]$Push
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Migration = Join-Path $Root "supabase\migrations\20260618120000_ooo_connect.sql"

if (-not (Test-Path $Migration)) {
  Write-Error "Migration not found: $Migration"
}

Write-Host "OOO connect migration for Supabase TEST project" -ForegroundColor Cyan
Write-Host ""
Write-Host "Prerequisite: paid_beta migration already applied (invite_codes, user_subscriptions)." -ForegroundColor Yellow
Write-Host ""
Write-Host "=== Option A: SQL Editor (no CLI) ===" -ForegroundColor Green
Write-Host "1. https://supabase.com/dashboard → your TEST project"
Write-Host "2. SQL Editor → New query"
Write-Host "3. Copy ALL of this file:"
Write-Host "   $Migration"
Write-Host "4. Run → confirm tables ooo_vault_links, ooo_moments, ooo_timeline_lanes"
Write-Host ""

if ($Push) {
  if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) {
    Write-Host "Install Supabase CLI: winget install Supabase.CLI" -ForegroundColor Yellow
    exit 1
  }
  Set-Location $Root
  Write-Host "=== Option B: supabase db push ===" -ForegroundColor Green
  supabase db push
} else {
  Write-Host "To use CLI instead: .\scripts\apply-supabase-ooo-connect.ps1 -Push" -ForegroundColor Gray
  Write-Host "  (after: supabase login && supabase link --project-ref YOUR_TEST_REF)" -ForegroundColor Gray
}

# Copy migration to clipboard on Windows if available
try {
  Get-Content $Migration -Raw | Set-Clipboard
  Write-Host ""
  Write-Host "Migration SQL copied to clipboard — paste into Supabase SQL Editor." -ForegroundColor Green
} catch {
  Write-Host "Open the migration file manually to copy SQL." -ForegroundColor Gray
}
