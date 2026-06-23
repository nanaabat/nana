# Copy Ooo.Rhino + dependencies to a single folder for Rhino PlugInManager.
# Usage: .\scripts\deploy-plugin.ps1
#        .\scripts\deploy-plugin.ps1 -Target "C:\Users\nanaa\OneDrive\Desktop\Ooo-Rhino-Plugin"

param(
    [string]$Target = "$env:USERPROFILE\OneDrive\Desktop\Ooo-Rhino-Plugin"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "Building..." -ForegroundColor Cyan
& "$Root\scripts\build.ps1"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$bin = Join-Path $Root "src\Ooo.Rhino\bin\Release\net48"
if (-not (Test-Path $bin)) {
    Write-Error "Build output not found: $bin"
}

$rhino = Get-Process -Name "Rhino" -ErrorAction SilentlyContinue
if ($rhino) {
    Write-Host ""
    Write-Host "Rhino is running - quit all Rhino windows first, then run this script again." -ForegroundColor Red
    Write-Host "The plugin DLL is locked; copying now would leave the old Ooo.Client.dll in place." -ForegroundColor Yellow
    exit 1
}

New-Item -ItemType Directory -Force -Path $Target | Out-Null

Copy-Item "$bin\*" $Target -Include "*.rhp","*.dll" -Force

$rhp = Join-Path $Target "Ooo.Rhino.rhp"
Write-Host ""
Write-Host "Deployed to: $Target" -ForegroundColor Green
Write-Host "Install in Rhino (_PlugInManager) -> $rhp" -ForegroundColor Green
Write-Host "Keep all .dll files in that folder - do not copy .rhp alone." -ForegroundColor Yellow
