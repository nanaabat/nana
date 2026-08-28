# People Ops + Beta Testers — company management architecture

Apple-style principle: **one person can wear several hats, but each hat has its own system of record.** Never stuff employment, contractor payouts, admin keys, and beta testing into one table or one admin tab.

## Three relationships (never conflate)

| Relationship | Meaning | System of record | Admin home |
|--------------|---------|------------------|------------|
| **Works for Esi** | Employee, contractor, intern, advisor | `esi_people` | `/admin/people` |
| **Tests Esi** | Paid/invited beta participant | `beta_tester_profiles` (+ `beta_code_requests`) | `/admin/testers` |
| **Runs Esi ops** | Can open Admin OS / ledger | `ESI_ADMIN_EMAILS` + `esi_team_admins` | `/admin/access` |

Someone can be all three (hired engineer who has admin + tests as `cohort=team`). Links are by email / `user_id`, not by merging tables.

## Staff vs Volunteer engineer

| Role | Product / access | Admin OS | GitHub push |
|------|------------------|----------|-------------|
| **Staff / admin** | `resolvePlanForUser` → `staff` when email is in `ESI_ADMIN_EMAILS` or `esi_team_admins`. Bypasses paywall; unlimited vault caps. | Yes | Separate (org ownership) |
| **Volunteer engineer** | Complimentary `user_subscriptions` with `product=volunteer_engineer` (Pro Beta caps). | **No** | Manual collaborator **Write** on `nanaabat/nana` |
| **Temp engineer** | Legal path; `product=temp_engineer` + OOO grant checklist. | **No** | Usually none |
| **Paid Pro Beta** | Stripe → `user_subscriptions` with Stripe ids. | No | No |

### Canonical OG Staff emails (both esi-test and tryesi / esi-main)

Keep these in **Vercel** `ESI_ADMIN_EMAILS` (and local `.env`) for **esi-test** and **esi-main**. Sync scripts only push the key from secrets; they do not hardcode values.

- `turkson.nanaabaa@gmail.com`
- `turks22n@mtholyoke.edu`
- `nturkson@gsd.harvard.edu`

Do **not** remove other emails already present in that env var without evidence. Team admins (non-OG) stay in `/admin/access` → `esi_team_admins`, not in the env list.

Operator check: Vercel → project **esi-test** and **esi-main** → Settings → Environment Variables → `ESI_ADMIN_EMAILS` includes all three (comma-separated, lowercase ok).

Staff do **not** need a Stripe or waived row for Admin OS / paywall bypass. A missing env entry is why an owner can look Free.

### Volunteer engineer ops

1. Add emails to private `secrets/volunteer-engineers/emails.txt` (see that folder README).
2. Grant Pro Beta on **both** AWS DBs:

```bash
cd new/esi
node scripts/apply-aws-volunteer-engineer-grants.mjs --also-main
```

3. Count volunteers (vs other waived seats):

```sql
select count(*) from user_subscriptions
where status in ('active','trialing')
  and product = 'volunteer_engineer'
  and coalesce(nullif(trim(stripe_subscription_id),''),'') = '';
```

4. GitHub: repo **Settings → Collaborators → Add people** with role **Write** (not Admin). App code cannot grant this.

Never put volunteer emails in `ESI_ADMIN_EMAILS` or grant them `/admin/access`.

## Org map

```mermaid
flowchart TB
  subgraph talent [Talent pipeline]
    Careers["Careers ATS<br/>applied → interview → offer → hired"]
    Inbox["Applications inbox<br/>beta / careers / head lead / sales"]
  end

  subgraph people [People Ops — works for Esi]
    Employees["Employees<br/>from careers hire"]
    Contractors["Contractors<br/>Head Leads + others"]
    Directory["Directory + lifecycle<br/>onboard → active → leave → alumni"]
    Onboard["Onboarding checklist<br/>access, tools, legal"]
  end

  subgraph beta [Beta Program Ops — tests Esi]
    Roster["Beta testers roster<br/>canonical list + program window"]
    Invites["Invites / agreements"]
    IssueCare["Issue Care<br/>bug queue + fix loop ONLY"]
    Field["Head Lead field ops<br/>pods, payouts, /lead portal"]
  end

  subgraph access [Access overlay]
    TeamAccess["Team access<br/>capabilities / OG vs team"]
    Finance["Company ledger<br/>payroll OPEX"]
  end

  Careers -->|"Mark hired"| Employees
  Inbox --> Invites
  Inbox --> Careers
  Employees -.->|"optional"| TeamAccess
  Employees -.->|"cohort=team"| Roster
  Contractors --> Field
  Field --> Finance
  Roster --> IssueCare
  Invites --> Roster
```

## What each admin surface owns

### People (`/admin/people`)

Company directory for anyone who works **for** Esi.

### Beta testers (`/admin/testers`)

Canonical home for people who **test** the product.

### Issue Care (`/admin/issues`)

**Only** the bug/UX queue + fix loop.

### Growth (`/admin/growth`)

Campaign / field ops (formerly Beta program tab): Overview, Miniapps, Head Leads, Payouts, Invites, Legal, Calendar, Access.

See [ADMIN_OS.md](./ADMIN_OS.md) for the full console map. Admin home is `/admin` (launcher), not a shared tab strip.

### Careers ATS — KEEP

Ends at `hired`. Hire action **must** create/upsert `esi_people` (employee). Optional: issue beta (product access) and/or grant admin.

## Data model — `esi_people`

```text
esi_people
  email, display_name, preferred_name, user_id
  relationship: employee | contractor | intern | advisor
  status: offer_accepted | onboarding | active | leave | ended | alumni
  title, department, manager_person_id
  start_date, end_date
  careers_application_id → careers_applications
  head_lead_id → head_beta_leads
  notes, created_by, updated_by, timestamps

esi_people_events          — audit (status changes, links, notes)
esi_people_onboarding_items — checklist rows per person
```

Head Leads stay in `head_beta_leads` for payout economics. `esi_people.head_lead_id` is the bridge so contractors show in the company directory without duplicating pod math.

## Capabilities

| Capability | Opens |
|------------|--------|
| `people_ops` | `/admin/people` + people APIs |
| `beta_testers` | `/admin/testers` |
| `issue_care` | `/admin/issues` |
| `beta_program` / `beta_invites` | `/admin/growth` |
| `manage_team_roster` | `/admin/access` mutations (OG) |

## Hire → People flow

1. ATS advances to `offer` → admin **Mark hired**
2. `markCareersHired` updates application **and** upserts `esi_people` (`relationship=employee`, `status=offer_accepted` or `onboarding`)
3. Onboarding checklist created (default items)
4. Optional actions from People or Applications:
   - Issue beta invite (`cohort=team`)
   - Grant team admin (OG only)
   - Set start date → `active`

## What we deliberately defer (v2+)

- PTO / time off
- Performance reviews / scorecards UI (DB stub already exists for interviews)
- Equipment / laptop inventory
- Compensation bands in People UI (keep sensitive $$ in ledger / private notes)
- External payroll sync (Gusto/Rippling) — Head Lead ledger remains the contractor path
- Full org-chart visual (manager_person_id is enough for v1)

## Gaps this closes

| Gap before | Fix |
|------------|-----|
| `hired` was ATS-only; no employee record | `esi_people` on hire |
| Head Leads only under Beta program | Also listed under People → Contractors |
| Beta roster split across Issue Care + inbox + invites | Dedicated Beta testers tab |
| Issue Care mixed triage + roster | Issue Care = queue; Beta testers = roster |
| `cohort=team` unused | People onboarding can seed team testers |
| No onboarding after hire | Checklist table + People panel |
| Admin access disconnected from hire | Onboarding item → Team access |

## Implementation phases

1. **Foundation** — migration, capabilities, People + Beta testers tabs, hire → person
2. **Beta testers** — move engagement UI; discontinue/continue on roster; Issue Care slim
3. **People depth** — onboarding checklist, contractor sync from Head Leads, directory filters
4. **Polish** — audit events UI, exports, wave labels, manager hierarchy UI
