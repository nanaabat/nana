# Admin OS — separate console bodies

Admin is no longer one mega-tab strip. **`/admin` is a launcher**; each company system is its own console route.

## Launcher

| Path | Job |
|------|-----|
| `/admin` | Admin OS home — capability-gated console cards |

Legacy `/admin?tab=…` URLs redirect into the matching console (see `lib/admin/consoles.ts` → `redirectPathForLegacyTab`).

## Consoles

| Body | Route | Capability | Status |
|------|-------|------------|--------|
| Operations | `/admin/ops` | any admin | Live — calendar + team chat; inbox link |
| Finance | `/admin/finance` | `company_finance` | Live — summary + `/q8n4x2` ledger |
| People | `/admin/people` | `people_ops` | Live — employees / contractors |
| HR | `/admin/hr` | any admin | Shell — careers inbox deep-link |
| Testers | `/admin/testers` | `beta_testers` | Live — beta roster |
| Performance | `/admin/performance` | any admin | Live — cycles, bands, tester discount ladder |
| Issues | `/admin/issues` | `issue_care` | Live — bug queue |
| Growth | `/admin/growth` | `beta_program` | Live — Head Leads, payouts, invites |
| Legal | `/admin/legal` | `beta_program` | Live — agreements & acceptances |
| Trust | `/admin/trust` | any admin | Live: control registry, evidence, exceptions, policies, vendors |
| Landing | `/admin/landing` | analytics / publish | Live — analytics, changelog, blog |
| Products | `/admin/products` | `beta_program` | Shell — grants live under Growth for now |
| R&D | `/admin/rd` | any admin | Live — experiments & research tracks |
| Access | `/admin/access` | `view_team_roster` | Live — admin roster |
| Studio | `/admin/studio` | any admin | Live — add consoles + design launcher |

**Intake** stays at `/admin/application` (linked from Ops / Growth / HR).

**Custom consoles** created in Studio live at `/admin/c/{slug}`. Apply migration `20260715170000_admin_os_studio.sql`.

## Separation rules

- People ≠ Testers ≠ Access
- Finance ≠ Growth unit economics
- Issues ≠ Testers
- HR ≠ People (hire creates a People row)
- Legal ≠ Growth (Growth may deep-link; Legal is the home)
- Trust is the control program. Legal stays contracts and acceptances.
- R&D ≠ Products (early tracks vs shipped surfaces)
- Performance ≠ People directory (reviews live here; employment SoR stays People)
- Tester discount entitlements ≠ live Stripe coupons until offered in writing

## Code map

| Piece | Path |
|-------|------|
| Registry | `lib/admin/consoles.ts` |
| Auth gate | `lib/admin/require-admin-page.tsx` |
| Launcher | `components/admin/AdminOsHome.tsx` |
| Shell chrome | `components/admin/AdminConsoleShell.tsx` |
| Body pages | `app/(app)/admin/*/page.tsx` |

Related: [PEOPLE_AND_BETA_OPS.md](./PEOPLE_AND_BETA_OPS.md), [COMPANY_FINANCE_ARCHITECTURE.md](./COMPANY_FINANCE_ARCHITECTURE.md), [BETA_PROGRAM_HUB.md](./BETA_PROGRAM_HUB.md).
