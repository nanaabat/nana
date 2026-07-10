# Build OOO for Revit add-in (.dll + dependencies).
# Usage: .\scripts\build.ps1
#        .\scripts\build.ps1 -RevitVersion 2027
#        .\scripts\build.ps1 -Install   # copy to Revit Addins folder

param(
    [string]$RevitVersion = "2024",
    [switch]$Install
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Project = Join-Path $Root "src\Ooo.Revit\Ooo.Revit.csproj"
$AddinTemplate = Join-Path $Root "addin\Ooo.Revit.addin"
$tf = switch ($RevitVersion) {
    "2024" { "net48" }
    "2027" { "net10.0-windows" }
    default { "net8.0-windows" }
}

Write-Host "Building OOO for Revit $RevitVersion..." -ForegroundColor Cyan
$verbosity = if ($env:CI -eq 'true') { 'minimal' } else { 'quiet' }
dotnet build $Project -c Release -p:RevitVersion=$RevitVersion --verbosity $verbosity
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$bin = Join-Path $Root "src\Ooo.Revit\bin\Release\$tf"
if (-not (Test-Path $bin)) {
    Write-Error "Build output not found: $bin"
}

Write-Host "Done. Output: $bin" -ForegroundColor Green
Get-ChildItem $bin -Include "Ooo.Revit.dll", "Ooo.Client.dll" | ForEach-Object {
    Write-Host "  $($_.Name)" -ForegroundColor Gray
}

if ($Install) {
    $addinsDir = Join-Path $env:APPDATA "Autodesk\Revit\Addins\$RevitVersion"
    New-Item -ItemType Directory -Force -Path $addinsDir | Out-Null
    Copy-Item "$bin\Ooo.Revit.dll" $addinsDir -Force
    Copy-Item "$bin\Ooo.Client.dll" $addinsDir -Force -ErrorAction SilentlyContinue
    Copy-Item $AddinTemplate (Join-Path $addinsDir "Ooo.Revit.addin") -Force
    Write-Host "Installed to $addinsDir" -ForegroundColor Green
    Write-Host "Restart Revit $RevitVersion to load the add-in." -ForegroundColor Yellow
}
