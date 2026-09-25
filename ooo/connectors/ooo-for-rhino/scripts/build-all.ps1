# Build OOO for Rhino plugin for Rhino 7 and 8 (.rhp + dependencies).
# Usage: .\scripts\build-all.ps1
#        .\scripts\build-all.ps1 -Pack   # also writes dist/rhino7.zip, dist/rhino8.zip, dist/rhino8-mac.zip

param(
    [switch]$Pack
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Dist = Join-Path $Root "dist"
$Src = Join-Path $Root "src"

function Build-Project {
    param(
        [string]$ProjectDir,
        [string]$Label,
        [string]$Framework = ""
    )
    $csproj = Get-ChildItem -Path $ProjectDir -Filter "*.csproj" | Select-Object -First 1 -ExpandProperty FullName
    if (-not $csproj) { Write-Error "No csproj in $ProjectDir" }
    Write-Host "Building $Label..." -ForegroundColor Cyan
    $verbosity = if ($env:CI -eq 'true') { 'minimal' } else { 'quiet' }
    $args = @("build", $csproj, "-c", "Release", "--verbosity", $verbosity)
    if ($Framework) { $args += @("-f", $Framework) }
    # Stream dotnet output via Write-Host so it never pollutes the function's return value.
    & dotnet @args | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Resolve-Bin {
    param(
        [string]$ProjectDir,
        [string]$Tfm
    )
    $bin = Join-Path $ProjectDir "bin\Release\$Tfm"
    if (-not (Test-Path $bin)) {
        Write-Error "Build output not found: $bin"
    }
    return $bin
}

function Pack-Bundle {
    param(
        [string]$Name,
        [string]$Bin,
        [string]$SpeechFrom
    )
    $stage = Join-Path $Dist $Name
    if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    Copy-Item "$Bin\Ooo.Rhino.rhp", "$Bin\Ooo.Client.dll" $stage -Force
    $speech = Join-Path $Bin "System.Speech.dll"
    if (-not (Test-Path $speech) -and $SpeechFrom) {
        $speech = Join-Path $SpeechFrom "System.Speech.dll"
    }
    if (Test-Path $speech) {
        Copy-Item $speech $stage -Force
        Write-Host "  Included System.Speech.dll" -ForegroundColor DarkGray
    }
    $zip = Join-Path $Dist "$Name.zip"
    if (Test-Path $zip) { Remove-Item -Force $zip }
    Compress-Archive -Path "$stage\*" -DestinationPath $zip
    Write-Host "Packed: $zip" -ForegroundColor Green
}

$r8Project = Join-Path $Src "Ooo.Rhino"
$r7Project = Join-Path $Src "Ooo.Rhino.R7"

# Rhino 8: net48 (Windows EchoSetup) + net8.0 (Mac EchoSetup)
Build-Project -ProjectDir $r8Project -Label "Rhino 8 (net48 + net8.0)"
$r8WinBin = Resolve-Bin -ProjectDir $r8Project -Tfm "net48"
$r8MacBin = Resolve-Bin -ProjectDir $r8Project -Tfm "net8.0"

# Rhino 7: net48 only
Build-Project -ProjectDir $r7Project -Label "Rhino 7 (net48)"
$r7Bin = Resolve-Bin -ProjectDir $r7Project -Tfm "net48"

if ($Pack) {
    New-Item -ItemType Directory -Force -Path $Dist | Out-Null
    Pack-Bundle -Name "rhino8" -Bin $r8WinBin -SpeechFrom $r8MacBin
    Pack-Bundle -Name "rhino8-mac" -Bin $r8MacBin
    Pack-Bundle -Name "rhino7" -Bin $r7Bin
}

Write-Host "Done. R8 Windows (net48): $r8WinBin" -ForegroundColor Green
Write-Host "Done. R8 Mac (net8.0): $r8MacBin" -ForegroundColor Green
Write-Host "Done. R7: $r7Bin" -ForegroundColor Green
