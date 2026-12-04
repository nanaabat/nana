# Doud domain migration

Status: plan plus safe code prep on `cursor/no-esi-links-a12d` (PR #1267). Nothing here has been applied to DNS, Vercel domains, Deployment Protection, Google OAuth, GoTrue, Resend, or Stripe.

Praise: everything should run on Doud (`wedoudin.com`). The `@doud` profile links stay where they are for now:

- II.I: `https://ii.tryesi.com/u/doud`
- Vault: `https://vault.tryesi.com/u/doud`

Do not point those two links at a new host in this phase.

Public contact copy already goes to `/meet-doud`. This document is the backend cutover. A real Doud inbox is Praise's choice. The code does not pick `hello@` or `noreply@`.

Related runbooks: `new/esi/docs/aws-gotrue-auth.md`, `new/esi/docs/tryesi-google-auth-branding.md`, `new/esi/docs/tryesi-godaddy-dns.md`.

## What production does today

Observed 4 Dec 2026 with `dig`. Re-check every address on the day of a change. IPs move.

| Host | What it is | DNS now |
|---|---|---|
| `wedoudin.com` | Doud apex. Already on esi-main. | A `76.76.21.21`. NS `ns01/ns02.domaincontrol.com` (GoDaddy). |
| `www.wedoudin.com` | Public site. Already on esi-main. | CNAME `cname.vercel-dns.com`. |
| `tryesi.com`, `esixvv.com` | Old marketing names. App 308s `tryesi.com` and `www.tryesi.com` to `esixvv.com`, except the Stripe webhook. | A `76.76.21.21`. GoDaddy NS. |
| `ii.tryesi.com` | II.I. Stays. | CNAME `cname.vercel-dns.com`. |
| `vault.tryesi.com` | Vault. Stays. | CNAME `cname.vercel-dns.com`. |
| `legacy.tryesi.com` | Legacy product host. | CNAME `cname.vercel-dns.com`. |
| `m7k9n2.tryesi.com` | Opaque esi-test stage. | CNAME `cname.vercel-dns.com`. |
| `p4x2q8.tryesi.com` | Opaque admin preview. Host-only cookies. | CNAME `cname.vercel-dns.com`. |
| `line.tryesi.com` | In the GoTrue allow list. No public DNS answer. | none |
| `auth.tryesi.com` | AWS GoTrue (not Vercel). Google's redirect host. | A `18.225.17.247` |
| `ooo-esi-main.tryesi.com` | Production OOO Core. | A `3.143.9.95` |
| `ooo-esi-test.tryesi.com` | Test OOO Core. | A `3.139.94.116` |

Sessions: browsers on `tryesi.com`, `www.tryesi.com`, `ii.tryesi.com`, `vault.tryesi.com`, and `line.tryesi.com` get `Domain=.tryesi.com`. `esixvv.com`, `wedoudin.com`, `p4x2q8.tryesi.com`, and `m7k9n2.tryesi.com` are host-only. A cookie set for `.tryesi.com` is not sent to `wedoudin.com`.

Sign-in providers:

- Google, via GoTrue `GET {auth}/auth/v1/authorize?provider=google`. Google's redirect URI is `https://auth.tryesi.com/auth/v1/callback`. The app then lands on `https://<the host you opened>/auth/callback`.
- Email and magic link, via GoTrue `/auth/v1/otp`, `/auth/v1/signup`, and `/auth/v1/token`. No second OAuth vendor.

`ESI_EMAIL_FROM` is already the Resend From header. Reply-To in product mail was the literal `admin@tryesi.com`. Meet Doud mail is sent as `ESI <admin@tryesi.com>` on purpose, not as `ESI_EMAIL_FROM`. ICS organizers use `calendar@tryesi.com`.

`NEXT_PUBLIC_APP_URL` is already env-driven (local default `http://localhost:3000`). `resolveMarketingAppOrigin` still rewrites `tryesi.com` and `esixvv.com` to `https://esixvv.com`.

## Order

Do not skip ahead. Each step keeps the previous host working until the new one answers.

1. **This branch.** Env readers exist. Defaults match production. Do not set the new variables.
2. **Praise picks the mailbox** (`hello@`, `noreply@`, or another local-part on `wedoudin.com`). Until then, mail stays on `admin@tryesi.com`.
3. **Resend verifies `wedoudin.com`** while `tryesi.com` stays verified. Do not change `ESI_EMAIL_FROM` yet.
4. **`auth.wedoudin.com` resolves and has TLS** on the same GoTrue box. `auth.tryesi.com` stays up.
5. **Google Cloud** gains the new redirect URI and authorized domain. The old URI stays.
6. **GoTrue allow list** already includes `https://www.wedoudin.com/**` and `https://wedoudin.com/**`. Confirm with a login on the preview host before changing `SITE_URL_MAIN` or `NEXT_PUBLIC_SUPABASE_URL`.
7. **App origin.** Set `NEXT_PUBLIC_APP_URL=https://www.wedoudin.com` in the same deploy that stops rewriting that host to `esixvv.com`. Not before.
8. **Marketing redirects.** `tryesi.com` and `esixvv.com` 308 to `https://www.wedoudin.com`, except `POST /api/billing/webhooks/stripe` until Stripe is updated.
9. **OOO, stage hosts, legacy, line.** After Core presents a cert for the new name. Test core before main core.
10. **Cookie parent last, and not while II.I and Vault stay on `tryesi.com`.** Leave `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN` unset until those hosts move. Setting it now makes `ii` and `vault` host-only and splits sessions.
11. **II.I and Vault hostnames.** A later phase. The `@doud` links stay on `ii.tryesi.com` and `vault.tryesi.com` until Praise says otherwise.

## Item by item

### `lib/config/public-hosts.ts`

| Current | Proposed | External setup | Risk if done early |
|---|---|---|---|
| `ESI_MARKETING_HOST` `esixvv.com` | `www.wedoudin.com` as the public origin. Keep `esixvv.com` and `tryesi.com` as 308 sources. | None for the apex. It already points at Vercel. Code change is a later PR. | Email links and OAuth fallback would jump to wedoudin before GoTrue allows the new Site URL. |
| `tryesi.com` / `www.tryesi.com` 308 to `esixvv.com` | 308 to `https://www.wedoudin.com`, still skipping `/api/billing/webhooks/stripe`. | No new DNS. Vercel already has the domains. | Stripe misses webhooks if the exception is removed first. Signed-in `tryesi.com` users look signed out on wedoudin (different cookie site). |
| `ii.tryesi.com`, `vault.tryesi.com` | Unchanged this phase. | None. | Changing the `@doud` hrefs breaks the exception Praise asked to keep. |
| `auth.tryesi.com` | `auth.wedoudin.com` beside it, then switch `NEXT_PUBLIC_SUPABASE_URL`. | See DNS below. TLS on the GoTrue host. Google redirect URI. | Google sign-in fails if the URL changes before the cert and the OAuth client agree. |
| `ooo-esi-main.tryesi.com`, `ooo-esi-test.tryesi.com` | `ooo.wedoudin.com` and `ooo-test.wedoudin.com` (names can change; the target cannot). | A records to the same addresses, plus a cert on Core. `ESI_OOO_CORE_URL` / `NEXT_PUBLIC_ESI_OOO_CORE_URL` update after that. | CAD Connect fails closed if the web app calls a name Core does not answer. |
| `m7k9n2.tryesi.com`, `p4x2q8.tryesi.com`, `legacy.tryesi.com` | Same labels under `wedoudin.com` when stage moves. Not part of the public cutover. | CNAME `cname.vercel-dns.com` after the name is added on the matching Vercel project. | Mixing stage cookies into production if they join the shared parent too early. `p4x2q8` must stay host-only. |
| `line.tryesi.com` | Drop from the allow list if it stays without DNS, or give it a real name under wedoudin when Line ships. | None today. | An allow-list entry for a dead host is harmless. A live redirect to it is not. |
| `ESI_AUTH_REDIRECT_WILDCARDS` | Add the new names before removing the old ones. `www.wedoudin.com` is already on the list. | `node new/esi/scripts/sync-aws-gotrue-redirects.mjs` after the edit. Needs AWS SSM to `esi-supabase-test`. | A missing allow-list entry sends Google back to `SITE_URL_MAIN` (`https://tryesi.com` today). |

This file is not env-driven in this PR. Flipping a host constant changes production redirects. The plan is the switch.

### Cookie domain `.tryesi.com`

Proposed later value: `.wedoudin.com`.

Code now: `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN`. Unset means `.tryesi.com`. A browser only stores the attribute when the page's host is that parent. `www.wedoudin.com` therefore stays host-only today. `ii.tryesi.com` and `vault.tryesi.com` still share `.tryesi.com`.

Do not set the variable while II.I and Vault remain on `tryesi.com`. The moment it is `.wedoudin.com`, those two hosts stop receiving a shared cookie. People signed in on Vault would not be signed in on II.I until they sign in again on each host. Existing `.tryesi.com` cookies remain in the browser until Sign out or expiry (400 days) but are not sent to `wedoudin.com`.

Sign-out on tryesi hosts still clears `.tryesi.com`. That path is unchanged while the env is unset.

`esixvv.com` stays host-only. `p4x2q8` and `m7k9n2` stay host-only.

### OAuth and GoTrue

Providers to touch: **Google Cloud OAuth client** used by GoTrue, and **GoTrue itself** (email OTP uses the same Site URL and allow list). There is no Apple or GitHub provider in the app.

| Step | Where | Value to add. Do not remove the old one yet. |
|---|---|---|
| Authorized domain | Google Cloud consent screen | `wedoudin.com` |
| JavaScript origins | Google Cloud OAuth client | `https://wedoudin.com`, `https://www.wedoudin.com`, `https://auth.wedoudin.com` |
| Redirect URI | Google Cloud OAuth client | `https://auth.wedoudin.com/auth/v1/callback` |
| Keep | Google Cloud | `https://auth.tryesi.com/auth/v1/callback` until a full day of sign-in works on the new host |
| Allow list | GoTrue `ADDITIONAL_REDIRECT_URLS_MAIN` | Already has wedoudin. Add any new product host before it is served. |
| Site URL | GoTrue `SITE_URL_MAIN` | Move from `https://tryesi.com` to `https://www.wedoudin.com` only after the allow list contains that origin. This is the fallback when `redirect_to` is rejected. |
| App env | Vercel `NEXT_PUBLIC_SUPABASE_URL` | `https://auth.wedoudin.com` after `curl https://auth.wedoudin.com/auth/v1/health` succeeds |

People with a live session do not need to sign in again when only the auth hostname changes, as long as the cookie host is unchanged. They do get signed out of the marketing site if they only had a `.tryesi.com` cookie and the page moves to `wedoudin.com`. II.I and Vault sessions survive this phase because those hosts do not move.

### Mail (`lib/email/*`, Resend)

| Piece | Today | Later, after Praise names the inbox |
|---|---|---|
| From | `ESI_EMAIL_FROM` (already env) | `Doud <chosen@wedoudin.com>` once Resend shows the domain as verified |
| Reply-To | `admin@tryesi.com`, now via `ESI_EMAIL_REPLY_TO` | the same chosen mailbox, or a second one Praise names |
| Meet Doud From | `ESI <admin@tryesi.com>`, now via `DOUD_MEET_FROM` | same chosen mailbox. This path does not follow `ESI_EMAIL_FROM` |
| ICS organizer | `calendar@tryesi.com`, now via `ESI_CALENDAR_EMAIL` | a real calendar mailbox, or the same inbox if calendar mail is not wanted |
| Body sentences | Several templates still say `admin@tryesi.com` in the words of the email | Edit those sentences when the inbox exists. The header can change first. |
| YouTube / Instagram in the mail shell | `youtube.com/@tryesi`, Instagram `@esi.ii.i` | Brand choice, not DNS. Not changed here. |

Resend will show the real TXT and CNAME names after the domain is added. Copy those. Do not invent DKIM hostnames. Typical shape, filled in from the Resend dashboard:

| Type | Name | Value |
|---|---|---|
| TXT | `wedoudin.com` (or the host Resend shows) | the SPF TXT Resend shows. Merge with any existing SPF. Only one SPF TXT is valid. |
| CNAME | each DKIM host Resend shows (often `resend._domainkey` or a random label) | the target Resend shows |
| TXT | `_dmarc.wedoudin.com` if Resend or the current policy requires it | the policy Resend or the existing DMARC record shows |

Leave `tryesi.com` verified in Resend until a day of mail succeeds from the new From address. MX for receiving is only needed if the chosen address must accept replies in Resend's inbound product. If replies should hit an existing Google or other mailbox, add that provider's MX instead, and set Reply-To to that mailbox.

### Staff UI

`AdminFeatureRingsConsole` still says tryesi.com for the promote stamp. `AdminPerformanceConsole` placeholders are `founder@tryesi.com` and `peer-admin@tryesi.com`. These are staff-only. Change the words when the promote train and the staff addresses have real Doud names. Not in this PR. No DNS.

### `NEXT_PUBLIC_APP_URL` and other env

| Variable | Set it? | Effect while unset |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Later, to `https://www.wedoudin.com`, in the deploy that updates `resolveMarketingAppOrigin` | unchanged |
| `NEXT_PUBLIC_SUPABASE_URL` | Later, to `https://auth.wedoudin.com` | stays `auth.tryesi.com` |
| `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN` | Not until II.I and Vault move | `.tryesi.com` on the current shared hosts |
| `ESI_EMAIL_FROM` | After Resend verifies the new domain and Praise picks the local-part | current From |
| `ESI_EMAIL_REPLY_TO` | Same moment | `admin@tryesi.com` |
| `DOUD_MEET_FROM` | Same moment | `ESI <admin@tryesi.com>` |
| `ESI_CALENDAR_EMAIL` | When a calendar mailbox exists | `calendar@tryesi.com` |
| `ESI_OOO_CORE_URL`, `NEXT_PUBLIC_ESI_OOO_CORE_URL` | After the new Core name answers TLS | current `ooo-esi-*.tryesi.com` |

Do not set any of these on the preview for this PR.

### Tests and fixtures

Unit tests still describe today's redirects (`tryesi.com` to `esixvv.com`, cookie parent `.tryesi.com`). They should change in the PR that changes that behavior, not before. Fixture emails such as `admin@tryesi.com` in PDF tests are sample data.

### Vault install steps

`app/(app)/projects/install/page.tsx` tells people to open `vault.tryesi.com`. That sentence stays until the Vault host moves. The `@doud` Vault link stays `https://vault.tryesi.com/u/doud`.

### Stripe

`marketingApexRedirectUrl` does not redirect `/api/billing/webhooks/stripe` off `tryesi.com`. Keep that until the Stripe dashboard endpoint is the wedoudin URL and a test event returns 2xx. Then remove the exception. Webhook signing secret does not change if the endpoint id stays.

## DNS to add

Do not edit these until the matching phase above. Records already in place for `wedoudin.com` and `www.wedoudin.com` stay.

GoDaddy is the DNS host for `wedoudin.com` (`ns01.domaincontrol.com`). TTL 600 is enough.

| Phase | Type | Name | Value | Note |
|---|---|---|---|---|
| Auth | A | `auth.wedoudin.com` | the A answer for `auth.tryesi.com` that day (18.225.17.247 on 4 Dec 2026) | Same GoTrue box. Re-dig. Then a cert for `auth.wedoudin.com` on that box. |
| OOO main | A | `ooo.wedoudin.com` | the A answer for `ooo-esi-main.tryesi.com` that day (3.143.9.95 on 4 Dec 2026) | Cert on Core before the app calls it. |
| OOO test | A | `ooo-test.wedoudin.com` | the A answer for `ooo-esi-test.tryesi.com` that day (3.139.94.116 on 4 Dec 2026) | Test tier first. |
| Resend | TXT and CNAME | whatever Resend displays | whatever Resend displays | Not guessable from this repo. |
| Later, stage | CNAME | `m7k9n2.wedoudin.com`, `p4x2q8.wedoudin.com`, `legacy.wedoudin.com` | `cname.vercel-dns.com` | Add the domain on the matching Vercel project first. Vercel then shows a TXT verification name. Copy that TXT. Do not invent it. |
| Not this phase | | `ii`, `vault` | | Leave the existing CNAMEs on `tryesi.com`. |

No new record is required for `www.wedoudin.com`. It is already `cname.vercel-dns.com`.

`tryesi.com` and `esixvv.com` can keep their current A records. The app redirect, not DNS, sends people to wedoudin. Moving their NS or deleting them is out of scope.

## External steps that need Praise or an account owner

- Choose the Doud mailbox local-part.
- GoDaddy: add the A records above when a phase starts. API keys live outside the repo (`GODADDY_API_KEY` / `GODADDY_API_SECRET`).
- The GoTrue box: TLS for `auth.wedoudin.com`, then `SITE_URL_MAIN` and the allow list. AWS SSM as in `sync-aws-gotrue-redirects.mjs`.
- Google Cloud console: authorized domain, JavaScript origins, redirect URI. Keep the old callback until cutover is proven.
- Resend: add `wedoudin.com`, paste the records it shows, then change `ESI_EMAIL_FROM`.
- Vercel project `esi-main` (team `esi-57eb`): add a hostname only when a phase needs one. Do not change Deployment Protection, SSO, or existing domain targets in this work.
- Stripe dashboard: webhook endpoint URL, after the code exception is ready to retire.
- OOO Core host: certificate for the new name before `ESI_OOO_CORE_URL` changes.

## Code in this PR (no production behavior change while env is unset)

- `new/esi/lib/config/doud-domain-env.ts` reads the switches and returns today's values when they are unset.
- Shared cookie Domain uses that reader. `www.wedoudin.com` is allowed to share a parent later, but only if the parent matches the host. Today it stays host-only. `ii` and `vault` still get `.tryesi.com`.
- Product Reply-To, Meet Doud From, and ICS `calendar@` use the readers. Unset, they are still `admin@tryesi.com`, `ESI <admin@tryesi.com>`, and `calendar@tryesi.com`.
- Sentences inside email bodies that spell out `admin@tryesi.com` are unchanged.
- Host constants, redirects, Vault install copy, staff placeholders, and `@doud` II.I / Vault hrefs are unchanged.

Do not set `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN`, `ESI_EMAIL_REPLY_TO`, `DOUD_MEET_FROM`, or `ESI_CALENDAR_EMAIL` on Vercel for this pull request.
