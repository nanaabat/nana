# One-shot repair when NSIS shows:
#   "Esi cannot be closed" / "Failed to uninstall old application files.: 2"
# Run in an elevated PowerShell, then re-run the Esi installer.
# Does not delete vault data under %APPDATA%\Esi.

$ErrorActionPreference = "SilentlyContinue"

Write-Host "Stopping Esi.exe..."
Get-Process -Name "Esi" | Stop-Process -Force
Start-Sleep -Milliseconds 800
taskkill /F /IM Esi.exe /T 2>$null | Out-Null
Start-Sleep -Milliseconds 500

$patterns = @(
  "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
  "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
  "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*"
)

foreach ($pattern in $patterns) {
  Get-ItemProperty $pattern | Where-Object {
    $_.DisplayName -match '^Esi(\s|$)' -or
    $_.PSChildName -match 'esi\.desktop|com\.esi\.desktop'
  } | ForEach-Object {
    Write-Host "Clearing UninstallString under $($_.PSPath)"
    Remove-ItemProperty -LiteralPath $_.PSPath -Name "UninstallString" -Force
    Remove-ItemProperty -LiteralPath $_.PSPath -Name "QuietUninstallString" -Force
  }
}

Write-Host "Done. Run the Esi Windows installer again (no need to uninstall first)."
