; Merged by electron-builder into the generated NSIS script.
; Adds $INSTDIR to the current user's PATH without EnvVarUpdate.nsh (not on NSIS include path in CI).
;
; Install: append ";$INSTDIR" to HKCU\Environment Path (or set Path = $INSTDIR if empty), then broadcast.
; Uninstall: PowerShell removes the exact $INSTDIR segment from user Path (safe for semicolon lists).
;
; Note: Re-running setup without uninstall may append duplicate segments; rare in practice.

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

Function un.RemoveDirFromUserPath
  Pop $0
  nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "& { $$p = [Environment]::GetEnvironmentVariable(''Path'',''User''); $$d = ''$0''; if ($$null -ne $$p -and $$d) { $$n = ($$p -split '';'') | Where-Object { $$_ -and ($$_ -ne $$d) }; [Environment]::SetEnvironmentVariable(''Path'', ($$n -join '';''), ''User'') } }"'
  Pop $1
FunctionEnd

!macro customUnInstall
  Push $INSTDIR
  Call un.RemoveDirFromUserPath
!macroend
