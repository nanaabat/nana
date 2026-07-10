# Morpho mobile (Expo)

Phone capture app for **Morpho** — Timorph moments that land on the public creator page (`/u/[handle]`).

## Stack

- Expo + Expo Router (iOS + Android, one codebase)
- Supabase auth (Bearer) against the same Esi account
- `POST /api/moments` for Timorph (2 MB media cap, same as web)

## Setup

```bash
cd apps/morpho-mobile
cp .env.example .env
# fill EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY (staging)
# optional: EXPO_PUBLIC_ESI_API_URL=https://m7k9n2.tryesi.com
pnpm install
pnpm start
```

Then press `i` (iOS simulator / device) or `a` (Android).

## Screens

| Screen | Role |
|--------|------|
| Home | Morpho identity + link to public page |
| Sign in | Email/password → Supabase session |
| Timorph | Camera / library → caption → public/private → post |

## Deep link

Scheme: `morpho://`  
Public page: `{EXPO_PUBLIC_ESI_WEB_URL}/u/{handle}`

## Notes

- Default API/web URL is staging (`https://m7k9n2.tryesi.com`).
- iOS TestFlight first; Android from the same project when Timorph is stable.
- Storage upgrade beyond data-URL / 2 MB is a follow-up on the web API.
