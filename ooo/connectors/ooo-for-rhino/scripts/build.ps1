# Build OOO for Rhino connector.
# Requires: .NET SDK, Rhino 7/8 (RhinoCommon via NuGet)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "Building Ooo.Client..." -ForegroundColor Cyan
dotnet build src/Ooo.Client/Ooo.Client.csproj -c Release
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Building Ooo.Rhino (.rhp)..." -ForegroundColor Cyan
dotnet build src/Ooo.Rhino/Ooo.Rhino.csproj -c Release
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$rhp = Get-ChildItem -Recurse -Filter "Ooo.Rhino.rhp" src/Ooo.Rhino/bin/Release | Select-Object -First 1
if ($rhp) {
    Write-Host "Built: $($rhp.FullName)" -ForegroundColor Green
} else {
    Write-Host "Build OK (output may be Ooo.Rhino.dll - load via PlugInManager)" -ForegroundColor Yellow
}
