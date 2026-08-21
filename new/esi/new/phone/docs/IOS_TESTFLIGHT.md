# II.I Phone → TestFlight (Apple signing)

Signed installs need an **Apple Developer Program** membership ($99/year) and an app record in App Store Connect with bundle id `com.esi.ii1`.

## GitHub Actions secrets

Preferred (automatic signing + TestFlight upload):

| Secret | What |
|---|---|
| `ESI_IOS_TEAM_ID` | 10-char Team ID (Apple Developer → Membership) |
| `ESI_IOS_ASC_KEY_ID` | App Store Connect API Key ID |
| `ESI_IOS_ASC_ISSUER_ID` | Issuer ID (Users and Access → Integrations → App Store Connect API) |
| `ESI_IOS_ASC_KEY_P8_BASE64` | Base64 of the downloaded `AuthKey_XXXX.p8` (download once) |

Optional manual cert path (instead of ASC automatic signing):

| Secret | What |
|---|---|
| `ESI_IOS_BUILD_CERTIFICATE_BASE64` | Base64 of Apple Distribution `.p12` |
| `ESI_IOS_P12_PASSWORD` | `.p12` password |
| `ESI_IOS_PROVISIONING_PROFILE_BASE64` | Base64 of App Store `.mobileprovision` for `com.esi.ii1` |

Encode on macOS / Linux:

```bash
base64 -i AuthKey_XXXXXX.p8 | pbcopy
base64 -i distribution.p12 | pbcopy
base64 -i II1_AppStore.mobileprovision | pbcopy
```

Windows (PowerShell):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("AuthKey_XXXXXX.p8")) | Set-Clipboard
```

## One-time App Store Connect setup

1. Create app **II.I** with bundle id `com.esi.ii1`.
2. Create an App Store Connect API key (Admin or App Manager) and download the `.p8`.
3. Add the secrets above to the `nanaabat/nana` repo.
4. Run workflow **II.I Phone iOS** (workflow_dispatch). Signed builds upload to TestFlight.
5. In App Store Connect → TestFlight, add yourself as an internal tester (or create a public link).
6. Set Vercel env `NEXT_PUBLIC_ESI_II1_TESTFLIGHT_URL` to that invite/public link on esi-test / p4x2q8 / tryesi so `/explore/install` shows **Get on TestFlight**.

## Without secrets

CI still builds an **unsigned** IPA for Sideloadly / AltStore. Safari cannot install that IPA from a tap.
