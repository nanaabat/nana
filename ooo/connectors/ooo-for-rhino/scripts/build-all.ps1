# Build OOO for Rhino plugin for Rhino 7 and 8 (.rhp + dependencies).
# Usage: .\scripts\build-all.ps1
#        .\scripts\build-all.ps1 -Pack   # also writes dist/rhino7.zip, dist/rhino8.zip

param(
    [switch]$Pack
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Dist = Join-Path $Root "dist"
$Src = Join-Path $Root "src"

function Build-Target {
    param(
        [string]$ProjectDir,
        [string]$Label
    )
    $csproj = Get-ChildItem -Path $ProjectDir -Filter "*.csproj" | Select-Object -First 1 -ExpandProperty FullName
    if (-not $csproj) { Write-Error "No csproj in $ProjectDir" }
    Write-Host "Building $Label..." -ForegroundColor Cyan
    $verbosity = if ($env:CI -eq 'true') { 'minimal' } else { 'quiet' }
    # Stream dotnet output via Write-Host so it never pollutes the function's return value.
    dotnet build $csproj -c Release --verbosity $verbosity | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $bin = Join-Path $ProjectDir "bin\Release\net48"
    if (-not (Test-Path $bin)) {
        Write-Error "Build output not found: $bin"
    }
    return $bin
}

$r8Bin = Build-Target -ProjectDir (Join-Path $Src "Ooo.Rhino") -Label "Rhino 8"
$r7Bin = Build-Target -ProjectDir (Join-Path $Src "Ooo.Rhino.R7") -Label "Rhino 7"

if ($Pack) {
    New-Item -ItemType Directory -Force -Path $Dist | Out-Null
    foreach ($pair in @(
            @{ Name = "rhino8"; Bin = $r8Bin },
            @{ Name = "rhino7"; Bin = $r7Bin }
        )) {
        $stage = Join-Path $Dist $pair.Name
        if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
        New-Item -ItemType Directory -Force -Path $stage | Out-Null
        Copy-Item "$($pair.Bin)\Ooo.Rhino.rhp","$($pair.Bin)\Ooo.Client.dll" $stage -Force
        $zip = Join-Path $Dist "$($pair.Name).zip"
        if (Test-Path $zip) { Remove-Item -Force $zip }
        Compress-Archive -Path "$stage\*" -DestinationPath $zip
        Write-Host "Packed: $zip" -ForegroundColor Green
    }
}

Write-Host "Done. R8: $r8Bin" -ForegroundColor Green
Write-Host "Done. R7: $r7Bin" -ForegroundColor Green
