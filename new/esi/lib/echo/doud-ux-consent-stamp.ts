/**
 * Install-time Yes/No for UX activity. Default is no.
 * Writes ~/.esi/ux-consent.json and POSTs /api/doud/ux-consent.
 * ASCII only: these fragments sit inside EchoSetup.
 */

import {
  DOUD_UX_CONSENT_FILE,
  type DoudUxConsentSource,
} from "@/lib/doud/ux-consent";

export function buildDoudUxConsentPsFragment(source: DoudUxConsentSource): string {
  return `# Doud UX consent. Campus terms skip the prompt. Otherwise default is no.
$uxCampus = $false
if ($Token) {
  try {
    $uxExisting = Invoke-RestMethod -Uri "$AppUrl/api/doud/ux-consent" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 20
    if ($uxExisting.campus_terms -eq $true) { $uxCampus = $true }
  } catch {}
}
if ($uxCampus) {
  $uxOn = $true
  Write-Host "  Experience data: on. Covered by Doud Campus terms." -ForegroundColor DarkGray
} else {
  Write-Host ""
  Write-Host "  Doud can collect activity on Doud and Esi so we understand your experience"
  Write-Host "  and teach Doud. No geometry bytes. No screenshots stored. Default is no."
  $uxEnv = [Environment]::GetEnvironmentVariable("DOUD_UX_CONSENT")
  if ($uxEnv -match '^(y|yes|1)$') { $uxAns = 'Y' }
  elseif ($uxEnv -match '^(n|no|0)$') { $uxAns = 'N' }
  else { $uxAns = Read-Host "  Collect experience data? (Y/N)" }
  $uxOn = ($uxAns -match '^(y|yes)$')
}
$uxFile = Join-Path $esiDir "${DOUD_UX_CONSENT_FILE}"
$uxSource = if ($uxCampus) { 'doud_campus_terms' } else { '${source}' }
$uxJson = if ($uxOn) { '{"opted_in":true,"source":"' + $uxSource + '"}' } else { '{"opted_in":false,"source":"' + $uxSource + '"}' }
[IO.File]::WriteAllText($uxFile, $uxJson, (New-Object System.Text.UTF8Encoding $false))
if ($Token) {
  try {
    $uxBody = @{ opted_in = [bool]$uxOn; source = $uxSource; host = '${source}' } | ConvertTo-Json -Compress
    Invoke-RestMethod -Uri "$AppUrl/api/doud/ux-consent" -Method POST -Headers $script:AuthHeaders -Body $uxBody -ContentType "application/json" -UseBasicParsing -TimeoutSec 20 | Out-Null
  } catch {}
}
if (-not $uxCampus) {
  if ($uxOn) { Write-Host "  Experience data: on. You can change this later." -ForegroundColor DarkGray }
  else { Write-Host "  Experience data: off." -ForegroundColor DarkGray }
}
`;
}

export function buildDoudUxConsentShFragment(source: DoudUxConsentSource): string {
  return `# Doud UX consent. Campus terms skip the prompt. Otherwise default is no.
UX_CAMPUS=0
if [ -n "$TOKEN" ]; then
  UX_GET=$(curl -sS -H "Authorization: Bearer $TOKEN" "$APP_URL/api/doud/ux-consent" || true)
  case "$UX_GET" in
    *campus_terms*true*) UX_CAMPUS=1 ;;
  esac
fi
if [ "$UX_CAMPUS" = "1" ]; then
  UX_ON=1
  UX_SOURCE="doud_campus_terms"
  echo "  Experience data: on. Covered by Doud Campus terms."
else
  echo ""
  echo "  Doud can collect activity on Doud and Esi so we understand your experience"
  echo "  and teach Doud. No geometry bytes. No screenshots stored. Default is no."
  if [ "\${DOUD_UX_CONSENT:-}" = "y" ] || [ "\${DOUD_UX_CONSENT:-}" = "yes" ]; then
    UX_ANS=Y
  elif [ "\${DOUD_UX_CONSENT:-}" = "n" ] || [ "\${DOUD_UX_CONSENT:-}" = "no" ]; then
    UX_ANS=N
  else
    printf "  Collect experience data? (Y/N) "
    read -r UX_ANS || UX_ANS=N
  fi
  UX_ON=0
  case "$UX_ANS" in y|Y|yes|YES) UX_ON=1 ;; esac
  UX_SOURCE="${source}"
fi
if [ "$UX_ON" = "1" ]; then
  printf '%s' "{\\"opted_in\\":true,\\"source\\":\\"$UX_SOURCE\\"}" > "$ESI_DIR/${DOUD_UX_CONSENT_FILE}"
else
  printf '%s' "{\\"opted_in\\":false,\\"source\\":\\"$UX_SOURCE\\"}" > "$ESI_DIR/${DOUD_UX_CONSENT_FILE}"
fi
if [ -n "$TOKEN" ]; then
  UX_BOOL=false
  if [ "$UX_ON" = "1" ]; then UX_BOOL=true; fi
  UX_JSON="{\\"opted_in\\":$UX_BOOL,\\"source\\":\\"$UX_SOURCE\\",\\"host\\":\\"${source}\\"}"
  curl -sS -o /dev/null -X POST "$APP_URL/api/doud/ux-consent" \\
    -H "Authorization: Bearer $TOKEN" \\
    -H "Content-Type: application/json" \\
    -d "$UX_JSON" || true
fi
if [ "$UX_CAMPUS" = "1" ]; then
  :
elif [ "$UX_ON" = "1" ]; then
  echo "  Experience data: on. You can change this later."
else
  echo "  Experience data: off."
fi
`;
}
