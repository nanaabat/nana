# Print path to built .rhp for PlugInManager install.
$Root = Split-Path -Parent $PSScriptRoot
$rhp = Get-ChildItem -Recurse -Filter "Ooo.Rhino.rhp" (Join-Path $Root "src\Ooo.Rhino\bin") -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if ($rhp) {
    Write-Host $rhp.FullName
} else {
    Write-Host "No .rhp found. Run: .\scripts\build.ps1" -ForegroundColor Yellow
    exit 1
}
