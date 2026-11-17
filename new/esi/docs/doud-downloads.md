# Doud downloads on wedoudin.com

The top **doud** button on wedoudin.com opens `/get-doud`. That page offers the Doud
Desktop Host for Mac (Apple chip and Intel), Windows, and Linux (AppImage and .deb),
and highlights the installer that matches the visitor's computer.

## Who can download

| Visitor | What happens |
| --- | --- |
| Signed out | Sent to sign-in / sign-up, then back to `/get-doud` |
| Admin (`ESI_ADMIN_EMAILS`, or a team admin in the DB) | Downloads, no paywall |
| Current paid beta (any paid plan, or an active `user_subscriptions` row from Stripe or a complimentary invite code) | Downloads, no paywall |
| Paid team seat | Downloads, no paywall |
| Everyone else | Paywall: **Join the beta** (`/checkout`, invite code + $20/mo) and **See pricing** |

If the paid beta gate is off (`ESI_BETA_REQUIRE_SUBSCRIPTION=0`, or no `STRIPE_SECRET_KEY`),
any signed-in user can download, same as OOO connect.

Code: `lib/doud/download-entitlement.ts`, `app/get-doud/page.tsx`,
`app/api/doud/download/route.ts`, `lib/doud/release-assets.ts`.

## How the files stay private

Installers live in the **private** `nanaabat/doud` GitHub release. Buttons link to
`/api/doud/download?platform=…` on our own domain. That route checks the session and
entitlement on the server, then looks up the asset with a server-only token and
redirects the browser to GitHub's signed object URL, which expires within minutes.
The repo, the API URL, and the token never reach the browser. Signed out = `401`,
not entitled = `402`, entitled = `302`.

Platforms: `mac-arm64`, `mac-x64`, `windows-x64`, `linux-appimage`, `linux-deb`.
Assets are matched by name (`Doud-<version>-mac-arm64.dmg`, `…-mac-x64.dmg`,
`…-windows-x64-setup.exe`, `…-linux-x86_64.AppImage`, `…-linux-amd64.deb`), so a new
version works without a code change.

Analytics (`analytics_events`): `doud.download.started` (platform, reason, tag),
`doud.download.paywall`, `doud.download.unavailable` (platform, code).

## What to set in Vercel (wedoudin.com project, Production and Preview)

| Variable | Value |
| --- | --- |
| `DOUD_RELEASE_TOKEN` | **Required.** Fine-grained GitHub token, resource owner `nanaabat`, *Only select repositories* → `nanaabat/doud`, permission **Contents: Read-only**. Server-only; do not prefix with `NEXT_PUBLIC_`. |
| `DOUD_RELEASE_TAG` | Optional. e.g. `v0.1.0`. Unset or `latest` = latest published release, falling back to `v0.1.0`. |
| `DOUD_RELEASE_REPO` | Optional. Defaults to `nanaabat/doud`. |

Already set and reused: `ESI_ADMIN_EMAILS`, `ESI_BETA_REQUIRE_SUBSCRIPTION`,
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_BETA_MONTHLY`, `SUPABASE_SERVICE_ROLE_KEY`.

### Draft vs published release

GitHub hides **draft** releases from read-only tokens. `v0.1.0` is a draft today, so either:

1. **Recommended:** publish `v0.1.0` in `nanaabat/doud`. The repo stays private, so the
   files are still private; only the release stops being a draft. A read-only token works.
2. Keep it a draft and give the token **Contents: Read and write** on `nanaabat/doud`
   (broader than needed; not recommended), with `DOUD_RELEASE_TAG=v0.1.0`.

### Check it

1. Signed out, open `https://wedoudin.com/get-doud` → sign-in, then back.
2. As an admin → five buttons, yours highlighted; click one → the installer downloads.
3. As a signed-in free user → the paywall; `/api/doud/download?platform=mac-arm64` returns `402`.
4. With `DOUD_RELEASE_TOKEN` unset → entitled users get a `503` "temporarily unavailable".
