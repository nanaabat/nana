; Merged by electron-builder into the generated NSIS script.
; PATH install/uninstall without EnvVarUpdate.nsh (not on CI include path).
;
; IMPORTANT: Do not define Function un.* here — NSIS warning 6020 ("Uninstaller script code
; found but WriteUninstaller never used") when electron-builder merges this file. Keep all
; uninstall steps inside !macro customUnInstall only.
;
; Upgrade note: electron-builder runs the *previous* uninstaller before writing new files.
; On some machines that uninstaller returns Windows error 2 (file not found) or gets stuck
; on "cannot be closed". We skip that broken step and overwrite in place (keep user data).

!include "WinMessages.nsh"

; Force-stop Desk only after a short grace so quitAndInstall can flush auth to disk.
!macro customCheckAppRunning
  DetailPrint "Stopping Esi Desktop if it is running..."
  Sleep 1500
  nsExec::ExecToLog 'taskkill /IM Esi.exe /T'
  Pop $0
  Sleep 1200
  nsExec::ExecToLog 'taskkill /F /IM Esi.exe /T'
  Pop $0
  Sleep 500
!macroend

; Before files are touched: kill Desk and remove UninstallString so the installer
; does not ExecWait a missing/broken old-uninstaller.exe (error ": 2").
!macro customInit
  Sleep 1000
  nsExec::ExecToLog 'taskkill /IM Esi.exe /T'
  Pop $0
  Sleep 800
  nsExec::ExecToLog 'taskkill /F /IM Esi.exe /T'
  Pop $0
  Sleep 500

  SetRegView 64
  DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
  DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"
  DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
  DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"
  !ifdef UNINSTALL_REGISTRY_KEY_2
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "QuietUninstallString"
    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY_2}" "QuietUninstallString"
  !endif
  SetRegView 32
  DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
  DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"
  DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
  DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"
  !ifdef UNINSTALL_REGISTRY_KEY_2
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "QuietUninstallString"
    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY_2}" "QuietUninstallString"
  !endif
!macroend

; If an old uninstaller still ran and failed, do not abort the upgrade.
!macro customUnInstallCheck
  ClearErrors
  StrCpy $R0 0
!macroend

!macro customUnInstallCheckCurrentUser
  ClearErrors
  StrCpy $R0 0
!macroend

!macro customInstall
  SetOverwrite on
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
