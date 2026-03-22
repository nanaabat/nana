# Stops stale Esi Desktop processes that still show the OLD round "E" bubble.
# Safe to run before: npm run dev
#
# 1) Packaged app (NSIS / "Esi" product name)
Get-Process -Name "Esi" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# 2) Dev: Electron whose command line points at this desktop repo
$procs = Get-CimInstance Win32_Process -Filter "Name = 'electron.exe'" -ErrorAction SilentlyContinue
foreach ($p in $procs) {
  $cmd = $p.CommandLine
  if ($null -eq $cmd) { continue }
  if ($cmd -match 'esi[\\/].*desktop|esi-desktop') {
    Write-Host "Stopping electron PID $($p.ProcessId) (esi desktop path)"
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
  }
}

Write-Host "Done. Tray icon may linger until Explorer refreshes. Start fresh: npm run dev"
Write-Host "WARNING: This stops electron.exe only when the path matches 'esi' + 'desktop'. Close other Electron apps if unsure."
