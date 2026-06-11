# Mirror Desktop\ooo -> nana\ooo (one shot)
$DesktopOoo = "C:\Users\nanaa\OneDrive\Desktop\ooo"
$NanaOoo    = "C:\Users\nanaa\OneDrive\Desktop\nana\ooo"

if (-not (Test-Path $DesktopOoo)) {
    Write-Error "Desktop\ooo not found: $DesktopOoo"
}

# Skip helper docs that only exist on the old standalone folder
$Exclude = @("README-GITHUB-SETUP.md", "MOVED.md")

robocopy $DesktopOoo $NanaOoo /E /XO /R:1 /W:1 /NFL /NDL /NJH /NJS `
    /XF $Exclude | Out-Null

# robocopy: 0-7 = success
if ($LASTEXITCODE -ge 8) { exit $LASTEXITCODE }
exit 0
