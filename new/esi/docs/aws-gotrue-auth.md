# AWS GoTrue (auth.tryesi.com)

Production identity is **self-hosted GoTrue on AWS**, not Supabase Cloud and not Cognito.

| Piece | Value |
|-------|-------|
| Public auth host | `https://auth.tryesi.com` |
| EC2 | `esi-supabase-test` (`i-09370716d37d97e1f`, us-east-2) |
| Compose | `/opt/esi-supabase/docker-compose.yml` |
| Prod GoTrue service | `auth-main` → container `esi-supabase-auth-main-1` |
| Site URL | `SITE_URL_MAIN=https://tryesi.com` |
| Redirect allow list | `ADDITIONAL_REDIRECT_URLS_MAIN` → `GOTRUE_URI_ALLOW_LIST` |

The Next.js app still uses `@supabase/ssr` / `supabase-js` clients. Those speak the GoTrue API against `NEXT_PUBLIC_SUPABASE_URL=https://auth.tryesi.com`.

## Why ii.tryesi.com bounced to tryesi.com

GoTrue only honors `redirect_to` when it matches `GOTRUE_URI_ALLOW_LIST`. Missing hosts fall back to **Site URL** (`https://tryesi.com`).

Required production entries include:

- `https://tryesi.com/**`
- `https://www.tryesi.com/**`
- `https://p4x2q8.tryesi.com/**`
- `https://ii.tryesi.com/**` (and `/auth/callback` variants)

Canonical list: `lib/config/public-hosts.ts` (`ESI_AUTH_REDIRECT_WILDCARDS`).

## Sync allow list after host changes

```bash
node scripts/sync-aws-gotrue-redirects.mjs
```

Needs AWS CLI credentials that can `ssm:SendCommand` to the instance.

## App callback cookies

`/auth/callback` must copy session cookies onto the redirect response (see `app/auth/callback/route.ts`). Without that, OAuth succeeds but the browser never keeps the session.

## Local ticket pattern

Proxy and `getCurrentUser` treat the `sb-*-auth-token` cookie (or Bearer JWT) as a **local ticket**. They HMAC-verify HS256 with `GOTRUE_JWT_SECRET` (or `JWT_SECRET`) and do **not** call `supabase.auth.getUser()`.

- Live tokens (valid exp + HMAC) count as signed in.
- Expired tokens inside a 7-day grace window still count if a refresh token is present.
- Beyond grace, leftover `*.supabase.co` issuers, non-HS256, or a bad HMAC reject the ticket.
- Sign out is `POST /api/auth/sign-out`, which expires `sb-*` cookies including `.tryesi.com`.

## Cognito

Do not start a Cognito migration for day-to-day sign-in. Auth is already on AWS. Cognito would replace GoTrue, profiles JWT shape, Desk refresh, and RLS assumptions in a separate project.

## Echo device leases

CAD parking permits live in AWS RDS table `echo_device_leases` (not GoTrue refresh). Apply:

```bash
node scripts/apply-aws-echo-device-leases-migration.mjs
node scripts/apply-aws-echo-device-leases-migration.mjs --also-main
```

Rhino issues a lease once via `POST /api/echo/device-lease` while a GoTrue JWT is still valid, then remints Core with `x-echo-device-lease`. The same lease is the session for Desk, every CAD plugin (including Autodesk and Blender), Raspberry Pi, and robotics sims. Website login stays GoTrue.
