; Merged by electron-builder into the generated NSIS script.
; PATH install/uninstall without EnvVarUpdate.nsh (not on CI include path).
;
; IMPORTANT: Do not define Function un.* here — NSIS warning 6020 ("Uninstaller script code
; found but WriteUninstaller never used") when electron-builder merges this file. Keep all
; uninstall steps inside !macro customUnInstall only.

!include "WinMessages.nsh"

; Before upgrade: quit running Desk and drop stale uninstall entries whose binary is gone
; (Windows error 2 = file not found → "Failed to uninstall old application files.: 2").
!macro customInit
  nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "& { Get-Process -Name ''Esi'' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 900; $$paths = @(''HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'', ''HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'', ''HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*''); foreach ($$pattern in $$paths) { Get-ItemProperty $$pattern -ErrorAction SilentlyContinue | Where-Object { ($$_.DisplayName -match ''^Esi(\s|$)'' -or $_.PSChildName -match ''esi\.desktop|com\.esi\.desktop'') } | ForEach-Object { $$raw = [string]$$_.UninstallString; if (-not $$raw) { return }; $$exe = ($$raw -replace ''^\"([^\"]+)\".*'',''$$1''); if ($$exe -and -not (Test-Path -LiteralPath $$exe)) { Remove-Item -LiteralPath $$_.PSPath -Recurse -Force -ErrorAction SilentlyContinue } } } }"'
  Pop $0
!macroend

!macro customInstall
  ReadRegStr $0 HKCU "Environment" "Path"
  StrCmp $0 "" esi_path_only_inst
  StrCpy $0 "$0;$INSTDIR"
  WriteRegExpandStr HKCU "Environment" "Path" $0
  Goto esi_path_notify
  esi_path_only_inst:
  WriteRegExpandStr HKCU "Environment" "Path" "$INSTDIR"
  esi_path_notify:
  SendMessage ${HWND_BROADCAST} ${WM_WININICHANGE} 0 "STR:Environment" /TIMEOUT=500
!macroend

; Inline only — no Function un.* (avoids NSIS 6020 + electron-builder merge issues).
!macro customUnInstall
  nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "& { $$p = [Environment]::GetEnvironmentVariable(''Path'',''User''); $$d = ''$INSTDIR''; if ($$null -ne $$p -and $$d) { $$n = ($$p -split '';'') | Where-Object { $$_ -and ($$_ -ne $$d) }; [Environment]::SetEnvironmentVariable(''Path'', ($$n -join '';''), ''User'') } }"'
  Pop $0
!macroend
