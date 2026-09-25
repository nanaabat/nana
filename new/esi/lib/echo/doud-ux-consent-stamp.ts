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
  return `# Doud UX consent (default no). Skip prompt when DOUD_UX_CONSENT=y|n.
Write-Host ""
Write-Host "  Doud can collect activity on Doud and Esi so we understand your experience"
Write-Host "  and teach Doud. No geometry bytes. No screenshots stored. Default is no."
$uxEnv = [Environment]::GetEnvironmentVariable("DOUD_UX_CONSENT")
if ($uxEnv -match '^(y|yes|1)$') { $uxAns = 'Y' }
elseif ($uxEnv -match '^(n|no|0)$') { $uxAns = 'N' }
else { $uxAns = Read-Host "  Collect experience data? (Y/N)" }
$uxOn = ($uxAns -match '^(y|yes)$')
$uxFile = Join-Path $esiDir "${DOUD_UX_CONSENT_FILE}"
$uxJson = if ($uxOn) { '{"opted_in":true,"source":"${source}"}' } else { '{"opted_in":false,"source":"${source}"}' }
[IO.File]::WriteAllText($uxFile, $uxJson, (New-Object System.Text.UTF8Encoding $false))
if ($Token) {
  try {
    $uxBody = @{ opted_in = [bool]$uxOn; source = '${source}'; host = '${source}' } | ConvertTo-Json -Compress
    Invoke-RestMethod -Uri "$AppUrl/api/doud/ux-consent" -Method POST -Headers $script:AuthHeaders -Body $uxBody -ContentType "application/json" -UseBasicParsing -TimeoutSec 20 | Out-Null
  } catch {}
}
if ($uxOn) { Write-Host "  Experience data: on. You can change this later." -ForegroundColor DarkGray }
else { Write-Host "  Experience data: off." -ForegroundColor DarkGray }
`;
}

export function buildDoudUxConsentShFragment(source: DoudUxConsentSource): string {
  return `# Doud UX consent (default no). Skip prompt when DOUD_UX_CONSENT=y|n.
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
if [ "$UX_ON" = "1" ]; then
  printf '%s' '{"opted_in":true,"source":"${source}"}' > "$ESI_DIR/${DOUD_UX_CONSENT_FILE}"
else
  printf '%s' '{"opted_in":false,"source":"${source}"}' > "$ESI_DIR/${DOUD_UX_CONSENT_FILE}"
fi
if [ -n "$TOKEN" ]; then
  UX_JSON="{\\"opted_in\\":$([ "$UX_ON" = "1" ] && echo true || echo false),\\"source\\":\\"${source}\\",\\"host\\":\\"${source}\\"}"
  curl -sS -o /dev/null -X POST "$APP_URL/api/doud/ux-consent" \\
    -H "Authorization: Bearer $TOKEN" \\
    -H "Content-Type: application/json" \\
    -d "$UX_JSON" || true
fi
if [ "$UX_ON" = "1" ]; then
  echo "  Experience data: on. You can change this later."
else
  echo "  Experience data: off."
fi
`;
}
