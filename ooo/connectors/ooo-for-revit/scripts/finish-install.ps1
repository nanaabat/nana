# Copy staged/built Revit add-in files once Revit is not running.
# Usage: .\scripts\finish-install.ps1 -RevitVersion 2027
#        .\scripts\finish-install.ps1 -RevitVersion 2027 -Wait

param(
    [string]$RevitVersion = "2024",
    [switch]$Wait
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$AddinTemplate = Join-Path $Root "addin\Ooo.Revit.addin"
$tf = switch ($RevitVersion) {
    "2024" { "net48" }
    "2027" { "net10.0-windows" }
    default { "net8.0-windows" }
}
$bin = Join-Path $Root "src\Ooo.Revit\bin\Release\$tf"
$addinsDir = Join-Path $env:APPDATA "Autodesk\Revit\Addins\$RevitVersion"
$stageDir = Join-Path $addinsDir ".ooo-staging"

function Test-RevitRunning {
    return $null -ne (Get-Process -Name Revit -ErrorAction SilentlyContinue)
}

function Get-PluginVersionFromDll {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return $null }
    $text = [Text.Encoding]::Unicode.GetString([IO.File]::ReadAllBytes($Path))
    if ($text -match '0\.\d+\.\d+') { return $Matches[0] }
    return $null
}

function Copy-AddinFiles {
    param([string]$SourceDir)
    New-Item -ItemType Directory -Force -Path $addinsDir | Out-Null
    Copy-Item (Join-Path $SourceDir "Ooo.Revit.dll") $addinsDir -Force
    Copy-Item (Join-Path $SourceDir "Ooo.Client.dll") $addinsDir -Force -ErrorAction SilentlyContinue
    Copy-Item $AddinTemplate (Join-Path $addinsDir "Ooo.Revit.addin") -Force
}

if ($Wait) {
    Write-Host "Waiting for Revit $RevitVersion to close..." -ForegroundColor Yellow
    while (Test-RevitRunning) {
        Start-Sleep -Seconds 2
    }
}

if (Test-RevitRunning) {
    Write-Host "Revit $RevitVersion is still running. Quit Revit fully, then run:" -ForegroundColor Red
    Write-Host "  .\scripts\finish-install.ps1 -RevitVersion $RevitVersion" -ForegroundColor Cyan
    exit 1
}

$source = if (Test-Path (Join-Path $stageDir "Ooo.Revit.dll")) { $stageDir } else { $bin }
if (-not (Test-Path (Join-Path $source "Ooo.Revit.dll"))) {
    Write-Error "No built add-in found. Run .\scripts\build.ps1 -RevitVersion $RevitVersion first."
}

$targetDll = Join-Path $addinsDir "Ooo.Revit.dll"
$before = Get-PluginVersionFromDll $targetDll
Copy-AddinFiles -SourceDir $source
$after = Get-PluginVersionFromDll $targetDll

if (Test-Path $stageDir) {
    Remove-Item $stageDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "Installed OOO for Revit $RevitVersion to $addinsDir" -ForegroundColor Green
if ($before -and $after -and $before -ne $after) {
    Write-Host "Updated v$before -> v$after" -ForegroundColor Green
} elseif ($after) {
    Write-Host "Version: v$after" -ForegroundColor Green
}
Write-Host "Start Revit $RevitVersion to load the add-in." -ForegroundColor Yellow
