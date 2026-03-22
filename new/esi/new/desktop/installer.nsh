; Merged by electron-builder into the generated NSIS script.
; Adds the install directory to the current user's PATH (like "Add to PATH" in other installers).
; Requires NSIS Contrib EnvVarUpdate (bundled with the NSIS used by electron-builder).

!include "EnvVarUpdate.nsh"

!macro customInstall
  ${EnvVarUpdate} $0 "PATH" "A" "HKCU" "$INSTDIR"
!macroend

!macro customUnInstall
  ${EnvVarUpdate} $0 "PATH" "R" "HKCU" "$INSTDIR"
!macroend
