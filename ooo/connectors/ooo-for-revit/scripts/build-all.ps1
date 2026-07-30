# Build OOO for Revit add-in for Revit 2024–2027 (.dll + .addin → zip).
# Usage: .\scripts\build-all.ps1
#        .\scripts\build-all.ps1 -Pack
#        .\scripts\build-all.ps1 -Install -RevitVersion 2027

param(
    [switch]$Pack,
    [switch]$Install,
    [string]$RevitVersion = "2024"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Dist = Join-Path $Root "dist"
$AddinTemplate = Join-Path $Root "addin\Ooo.Revit.addin"
$Project = Join-Path $Root "src\Ooo.Revit\Ooo.Revit.csproj"
$SupportedYears = @("2024", "2025", "2026", "2027")

function Get-RevitTargetFramework {
    param([string]$Year)
    switch ($Year) {
        "2024" { return "net48" }
        "2027" { return "net10.0-windows" }
        default { return "net8.0-windows" }
    }
}

function Get-RevitBinPath {
    param([string]$Year)
    $tf = Get-RevitTargetFramework -Year $Year
    return Join-Path $Root "src\Ooo.Revit\bin\Release\$tf"
}

function Build-Target {
    param([string]$Year)
    Write-Host "Building Revit $Year..." -ForegroundColor Cyan
    $verbosity = if ($env:CI -eq 'true') { 'minimal' } else { 'quiet' }
    dotnet build $Project -c Release -p:RevitVersion=$Year --verbosity $verbosity | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -ne 0) {
        if ($Year -eq "2027" -and $env:CI -ne "true") {
            Write-Host "  Revit 2027 requires .NET 10 SDK. Install from dotnet.microsoft.com/download (CI builds this on GitHub)." -ForegroundColor Yellow
            $global:LASTEXITCODE = 0
            return $null
        }
        exit $LASTEXITCODE
    }
    $bin = Get-RevitBinPath -Year $Year
    if (-not (Test-Path $bin)) { Write-Error "Build output not found: $bin" }
    return $bin
}

function Stage-Zip {
    param([string]$Year, [string]$Bin)
    $stage = Join-Path $Dist "revit$Year"
    if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    Copy-Item "$Bin\Ooo.Revit.dll" $stage -Force
    Copy-Item "$Bin\Ooo.Client.dll" $stage -Force -ErrorAction SilentlyContinue
    Copy-Item $AddinTemplate (Join-Path $stage "Ooo.Revit.addin") -Force
    $zip = Join-Path $Dist "revit$Year.zip"
    if (Test-Path $zip) { Remove-Item -Force $zip }
    Compress-Archive -Path "$stage\*" -DestinationPath $zip
    Write-Host "Packed: $zip" -ForegroundColor Green
}

if ($Install) {
    & (Join-Path $PSScriptRoot "build.ps1") -RevitVersion $RevitVersion -Install
    exit $LASTEXITCODE
}

$built = @{}
foreach ($year in $SupportedYears) {
    $bin = Build-Target -Year $year
    if ($bin) { $built[$year] = $bin }
}

if ($Pack) {
    New-Item -ItemType Directory -Force -Path $Dist | Out-Null
    foreach ($year in $SupportedYears) {
        if (-not $built.ContainsKey($year)) { continue }
        Stage-Zip -Year $year -Bin $built[$year]
    }
}

Write-Host "Done." -ForegroundColor Green
foreach ($year in $SupportedYears) {
    Write-Host "  Revit $year -> $($built[$year])" -ForegroundColor Green
}
