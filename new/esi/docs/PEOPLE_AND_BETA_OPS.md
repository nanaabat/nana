# People Ops + Beta Testers — company management architecture

Apple-style principle: **one person can wear several hats, but each hat has its own system of record.** Never stuff employment, contractor payouts, admin keys, and beta testing into one table or one admin tab.

## Three relationships (never conflate)

| Relationship | Meaning | System of record | Admin home |
|--------------|---------|------------------|------------|
| **Works for Esi** | Employee, contractor, intern, advisor | `esi_people` | **People** |
| **Tests Esi** | Paid/invited beta participant | `beta_tester_profiles` (+ `beta_code_requests`) | **Beta testers** |
| **Runs Esi ops** | Can open `/admin` / ledger | `ESI_ADMIN_EMAILS` + `esi_team_admins` | **Team access** |

Someone can be all three (hired engineer who has admin + tests as `cohort=team`). Links are by email / `user_id`, not by merging tables.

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

### People (`/admin?tab=people`) — NEW

Company directory for anyone who works **for** Esi.

**Panels**
1. **Directory** — all `esi_people` (filter by relationship / status / department)
2. **Employees** — hired staff; create from careers or manually
3. **Contractors** — Head Leads (linked to `head_beta_leads`) + future contractors
4. **Onboarding** — checklist for new starts (admin access, beta tester flag, tools)

**Does not own:** invite codes, issue triage, payout accrual UI (those stay in Beta program; People only *links* to the contractor row).

### Beta testers (`/admin?tab=beta_testers`) — NEW (elevated)

Canonical home for people who **test** the product. Not buried under Issue Care.

**Panels**
1. **Roster** — accepted testers, program window, discontinue / continue
2. **Engagement** — usage, reports, prompts, subscription (moved from Issue Care “Accepted testers”)
3. **Waves / cohorts** — `beta` / `head_lead` / `team` (+ future wave labels)

**Intake** still flows through Applications inbox + Beta program → Invites. This tab is the **living roster**, not the application queue.

### Issue Care (`/admin?tab=issue_care`) — NARROWED

**Only** the bug/UX queue + fix loop. Link out to Beta testers for engagement. Testers panel becomes a thin redirect/alias during transition, then removed.

### Beta program (`/admin?tab=beta_program`) — KEEP

Campaign / field ops: Overview, Miniapps, Head Leads, Payouts, Invites, Legal, Calendar, Access. Head Lead **identity** also appears under People → Contractors; payouts stay here.

### Team access — KEEP

Who can open admin. Provisioning can be *started* from People onboarding, but the source of truth remains `esi_team_admins` / env.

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
| `people_ops` | People tab + people APIs |
| `beta_testers` | Beta testers roster / engagement |
| `issue_care` | Issue queue only |
| `beta_program` / `beta_invites` | Existing hub |
| `manage_team_roster` | Team access mutations (OG) |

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
