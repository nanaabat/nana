# Begin Flow & Beta Sign-In Plan

**Purpose:** Define how Begin works (sign-in first) and the most secure approach for auth during beta. Aligns with `esi-mvp-technical-spec.md` (Phase 1 auth) and `esi-mvp-ui-requirements.md` Â§11.

---

## 1. How Begin Works

| Action | Behavior |
|--------|----------|
| **Begin** (landing + header) | Goes to **sign-in** (e.g. `/login`). Does **not** go directly to dashboard. |
| **Sign in** (header link) | Same: goes to sign-in. |
| After successful sign-in | Redirect to **Dashboard** (`/dashboard`). |

**Rule:** No app (dashboard, projects, timeline) without an authenticated session. Unauthenticated requests to `/dashboard` (and other app routes) redirect to `/login`.

---

## 2. Recommended Auth for Beta: Secure & Simple

Use **Supabase Auth** (already in spec). For beta, avoid passwords entirely.

### 2.1 Two options only (no passwords in beta)

| Method | Why itâ€™s secure and good for beta |
|--------|-----------------------------------|
| **Magic link (email)** | No password to store, phish, or leak. User enters email; Supabase sends a one-time link. Click â†’ signed in. |
| **Google OAuth** | No password in your app. Google handles auth; you get a verified email and identity. Familiar for testers. |

Both are industry-standard and supported by Supabase. No password reset flow, no weak/reused passwords.

### 2.2 Why not passwords in beta

- More surface area (reset, storage, leakage).
- Beta testers often use throwaway or weak passwords.
- Magic link + Google is enough for Phase 1 and keeps security and implementation simple.

You can add email/password later if needed (e.g. â€œContinue with emailâ€ â†’ password or magic link).

### 2.4 Branding

- **UI brand:** Use **Esi**.
- **Google OAuth consent screen:** Use **Esi** (or **Esi by Aba** if you later want a parent brand visible).

### 2.5 Magic link for beta users

- **Flow:** User enters email on `/login` â†’ clicks "Send magic link" â†’ Supabase sends one email with a single sign-in link â†’ user clicks link â†’ lands on your auth callback â†’ session is created â†’ redirect to `/dashboard`.
- **What the link is:** A one-time URL that Supabase generates. You don't build the link yourself; Supabase handles it. You only set the **redirect URL** (your app's callback) in Supabase Dashboard.
- **What beta users see:** In Supabase Dashboard (Auth â†’ Email Templates) you can customize the **subject** and **body** of the magic-link email. For beta, e.g. **Subject:** "Sign in to Esi"; **Body:** "Click below to sign in. This link works once and expires in 1 hour." + the button Supabase inserts.
- **Expiry:** Magic links expire (e.g. 1 hour by default) in Supabase Auth settings. For beta, default is fine.

To use your own wording (e.g. "This is your beta sign-in link for Esi"), set it in Auth â†’ Email Templates in the Supabase Dashboard.

---

## 3. Security Practices for Beta

- **HTTPS only in production** â€” Next.js and Supabase use HTTPS; ensure production URL is HTTPS and redirect HTTP â†’ HTTPS.
- **Env vars** â€” Use `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for client-side Supabase. Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser; use it only in server-side code (e.g. API routes, server components) when you need to bypass RLS for admin tasks.
- **Row Level Security (RLS)** â€” Enable RLS on all tables. Policies: user can only read/write their own projects and states. Supabase anon key is public by design; RLS and your API checks protect data.
- **Session** â€” Use Supabase session (JWT) in a cookie or `getSession()`; validate in `lib/auth/session.ts` and in API routes. Redirect unauthenticated users to `/login`.
- **Redirect URLs** â€” In Supabase Dashboard (Auth â†’ URL Configuration), set Site URL and Redirect URLs to your real app URLs (e.g. `https://app.esi.design`, `http://localhost:3000` for dev). Only allow domains you control.

---

## 4. Costs and not storing passwords

### 4.1 Do you have to pay Google or anyone?

- **Google Sign-In (OAuth):** For normal consumer/web apps, **you do not pay Google**. Google Identity (sign-in with Google) is free for standard use. There are paid enterprise options (e.g. Beyond Corp, certain SLA features); for â€œsign in with Googleâ€ on a web app, youâ€™re not required to pay.
- **Supabase:** Auth (including magic link and Google) is part of Supabase. They have a **free tier** that includes a large number of monthly active users. You only pay if you outgrow that or use paid features. So for beta you typically pay **no one** for auth.

### 4.2 Can not having usersâ€™ passwords â€œfuck you upâ€ in the end?

**No.** Not storing passwords is usually *better* for you:

- **Security and liability:** If you donâ€™t store passwords, you canâ€™t leak them. Data breaches and â€œwe stored hashed passwords that got crackedâ€ are a major liability. With magic link + Google, the worst case is someone gets access to a userâ€™s email or Google account â€” thatâ€™s outside your system.
- **Compliance and best practice:** Many standards and auditors prefer â€œno passwordsâ€ or â€œdelegate to a strong provider.â€ Magic link and OAuth are widely accepted and often recommended.
- **User experience:** Plenty of products (Slack, Notion, Linear, etc.) offer magic link and/or Google as primary options. Users are used to it. You can always add optional email/password later if you need it for a specific segment.

**Tradeoffs:**

- You **rely on** email delivery (for magic link) and on Google (for OAuth). If email is down or a user has no Google account, they use the other option. For beta thatâ€™s enough.
- If you ever need â€œlogin without email or Googleâ€ (e.g. enterprise SSO, or â€œI only want a passwordâ€), you can add that later. Supabase supports email/password and other providers. Starting with magic link + Google does not lock you out of adding passwords later.

**Bottom line:** You donâ€™t have to pay Google for sign-in, and not having usersâ€™ passwords does not fuck you up â€” it reduces risk and is a solid long-term approach. You can add passwords later if you need them.

---

## 5. Beta Access Control (Optional)

| Approach | How | When to use |
|----------|-----|-------------|
| **Open beta** | Anyone can sign up with magic link or Google. Optionally rate-limit sign-ups (e.g. Supabase or API rate limit). | Maximize testers, low sensitivity. |
| **Invite-only** | In Supabase Dashboard: disable â€œEnable email signupsâ€ / restrict signups. Create users manually or via invite (e.g. Supabase Admin API or â€œInvite user by emailâ€). Only invited emails can sign in. | Closed beta, controlled list. |
| **Allowlist domain** | Allow sign-up only for certain email domains (e.g. `@yourcompany.com`). Implement in app: after Supabase sign-up, check `user.email` domain; if not allowed, sign out and show â€œBeta is invite-only.â€ | Middle ground. |

For many betas, **open beta with magic link + Google** is enough; add invite-only or allowlist if you need to limit who can create accounts.

---

## 6. Implementation Outline

1. **Routes**
   - `app/(auth)/login/page.tsx` â€” Sign-in UI: â€œContinue with Googleâ€, â€œOr continue with emailâ€ (magic link). Dark full-screen, centered card, Esi logo, Terms/Privacy links.
   - `app/(auth)/callback/route.ts` â€” Supabase auth callback: exchange code for session, set cookie if needed, redirect to `/dashboard`.
2. **Auth layer**
   - `lib/auth/session.ts` â€” `getCurrentUser()` (server), `getSession()` (client). Used by app layout and API routes.
   - Middleware (optional): on `/dashboard`, `/projects`, etc., if no session â†’ redirect to `/login`.
3. **Begin / Sign in links**
   - Landing â€œBeginâ€ and header â€œBeginâ€ â†’ `/login`.
   - Header â€œSign inâ€ â†’ `/login`.
4. **Env**
   - Already in `config/env.ts`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Add server-side `SUPABASE_SERVICE_ROLE_KEY` only if needed for admin operations; never expose to client.

---

## 7. Summary

| Question | Answer |
|----------|--------|
| Where does Begin go? | Sign-in page (`/login`). After login â†’ Dashboard. |
| Best way to sign in for beta? | Supabase Auth with **magic link** and **Google**; no passwords in beta. |
| Most secure for beta? | HTTPS, RLS, anon key only in client, service role only server-side, controlled redirect URLs. Optional: invite-only or domain allowlist. |

---

*Update this doc when you add invite-only logic, password support, or change redirect behavior.*

