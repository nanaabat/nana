# Beta program hub & miniapp visibility

Everything for the July Head Lead / paid beta campaign lives under one admin tab:

**Admin → Beta program** (`/admin?tab=beta_program`)

Sub-panels: Overview · Miniapps · Head Leads · Payouts · Invites · Calendar · Access

## Visibility model

| Level | Who | Examples |
|-------|-----|----------|
| **Public** | Anyone | `/beta-leads`, `/beta`, `/waitlist` |
| **Private** | Company admins (`/admin`) | Payouts, invites, overview, access grants |
| **Restricted** | Specific people | `/lead` (Head Leads), host calendar, lounge |

Restricted access is granted by:

1. **Head Lead roster** (`head_beta_leads.email`) → `/lead`
2. **Scheduler hosts** (`ESI_BETA_SCHEDULER_HOSTS`) → calendar
3. **Allowlist grants** (`program_miniapp_grants`) → any restricted miniapp

## Migrations

```bash
# In Supabase SQL editor (order matters if fresh):
# 20260710120000_head_lead_payouts.sql
# 20260710130000_program_miniapp_grants.sql
```

## Head Lead portal

- URL: `/lead` (noindex)
- API: `GET /api/lead/me`
- Shows pod progress, $2.50 share owed, training hours

## Admin APIs

| Path | Purpose |
|------|---------|
| `GET/POST /api/admin/program-miniapps` | Catalog + grant/revoke allowlist |
| `GET/POST /api/admin/head-leads` | Leads + accrue |
| `POST /api/admin/head-leads/payouts/:id/pay` | Mark paid → payroll OPEX |

Registry source of truth: `lib/beta/program-miniapps.ts`
