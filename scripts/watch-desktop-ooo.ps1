# Watch Desktop\ooo and mirror to nana\ooo (git-tracked) while Cursor stays open.
# Push manually:  .\nana\scripts\push-ooo.ps1 -Message "..."
# Or auto-push:   .\nana\scripts\watch-desktop-ooo.ps1 -AutoPush

param(
    [switch]$AutoPush,
    [int]$DebounceSeconds = 2
)

$ErrorActionPreference = "Stop"
$DesktopOoo = "C:\Users\nanaa\OneDrive\Desktop\ooo"
$NanaRoot   = "C:\Users\nanaa\OneDrive\Desktop\nana"
$SyncScript = Join-Path $NanaRoot "scripts\sync-ooo-from-desktop.ps1"
$PushScript = Join-Path $NanaRoot "scripts\push-ooo.ps1"

if (-not (Test-Path $DesktopOoo)) {
    Write-Error "Desktop\ooo not found."
}

function Sync-Ooo {
    & $SyncScript | Out-Null
}

function Maybe-Push {
    if (-not $AutoPush) { return }
    Set-Location $NanaRoot
    $dirty = git status --porcelain ooo/
    if ($dirty) {
        $ts = Get-Date -Format "yyyy-MM-dd HH:mm"
        & $PushScript -Message "Sync OOO from Desktop ($ts)"
    }
}

# Initial sync
Sync-Ooo
Write-Host "[ooo-sync] Watching $DesktopOoo" -ForegroundColor Cyan
Write-Host "[ooo-sync] Git copy:  $NanaRoot\ooo" -ForegroundColor Cyan
Write-Host "[ooo-sync] AutoPush:  $AutoPush" -ForegroundColor Cyan
Write-Host "[ooo-sync] Push manually: .\nana\scripts\push-ooo.ps1 -Message '...'" -ForegroundColor DarkGray

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $DesktopOoo
$watcher.IncludeSubdirectories = $true
$watcher.EnableRaisingEvents = $true
$watcher.NotifyFilter = [IO.NotifyFilters]'FileName, LastWrite, Size'

$timer = New-Object System.Timers.Timer
$timer.Interval = $DebounceSeconds * 1000
$timer.AutoReset = $false

$onChange = {
    $timer.Stop()
    $timer.Start()
}

Register-ObjectEvent $watcher Changed -Action $onChange | Out-Null
Register-ObjectEvent $watcher Created -Action $onChange | Out-Null
Register-ObjectEvent $watcher Deleted -Action $onChange | Out-Null
Register-ObjectEvent $watcher Renamed -Action $onChange | Out-Null

Register-ObjectEvent $timer Elapsed -Action {
    try {
        Sync-Ooo
        Maybe-Push
        Write-Host "[ooo-sync] synced $(Get-Date -Format 'HH:mm:ss')" -ForegroundColor Green
    } catch {
        Write-Host "[ooo-sync] error: $_" -ForegroundColor Red
    }
} | Out-Null

try {
    while ($true) { Start-Sleep -Seconds 3600 }
} finally {
    $watcher.EnableRaisingEvents = $false
    $watcher.Dispose()
    $timer.Dispose()
}
