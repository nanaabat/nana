/** Windows mic privacy steps for Doud voice (ASCII-only in PowerShell / .cmd). */

export const DOUD_WINDOWS_MIC_SETUP_NOTE =
  "For Doud to hear you: Privacy and security, Microphone, allow desktop apps. Then Sound, Input, pick your mic and confirm the level bar moves when you talk.";

/** PowerShell lines shown during voice Doud setup. Caller must ensure $esiDir exists if needed. */
export function buildDoudMicWindowsHintPsFragment(): string {
  return `Write-Host "  For Doud to hear you:" -ForegroundColor Yellow
Write-Host "  Windows Settings > Privacy and security > Microphone" -ForegroundColor Yellow
Write-Host "  Turn on access and allow desktop apps." -ForegroundColor Yellow
Write-Host ""`;
}

/** Batch echo block for the outer .cmd wrapper (voice installs only). */
export function buildDoudMicWindowsHintCmdEchoFragment(): string {
  return `echo   For Doud to hear you:
echo   Windows Settings ^> Privacy and security ^> Microphone
echo   Turn on access and allow desktop apps.
echo.`;
}
