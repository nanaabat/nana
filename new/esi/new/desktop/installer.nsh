; Merged by electron-builder into the generated NSIS script.
; PATH install/uninstall without EnvVarUpdate.nsh (not on CI include path).
;
; IMPORTANT: Do not define Function un.* here — NSIS warning 6020 ("Uninstaller script code
; found but WriteUninstaller never used") when electron-builder merges this file. Keep all
; uninstall steps inside !macro customUnInstall only.

!include "WinMessages.nsh"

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
