# Performance console — architecture

**Route:** `/admin/performance`  
**Migration:** `20260715180000_performance_console.sql`  
**Framework code:** `lib/performance/frameworks.ts` (laws = product rules; version in git)

## Why this exists

People Ops deferred performance reviews. Testers need a clear path from contribution → **future pricing discount**. Founders and advisors need the same discipline VCs will diligence. This console is the system of record for **cycles, written packets, checklists, bands, and tester discount entitlements**.

## Big-tech patterns → Esi laws

| Pattern | Inspiration | Esi law |
|---------|-------------|---------|
| OKRs + few objectives | Google | Impact over activity; employee goals are 1–3 |
| Written narratives | Amazon | Written evidence every cycle |
| Calibration | Google / Meta | Second reader before bands stick |
| Hard outputs | Tesla | First-principles artifacts (ship, bugs, cash) |
| Transparent rewards | Esi | Tester discount ladder is published + versioned |

We do **not** copy Meta stack-rank rituals or Amazon LP text verbatim. Rubrics are Esi-owned.

## Subject lenses

| Lens | Subject key | Primary systems |
|------|-------------|-----------------|
| Employees | email / person id | `esi_people` |
| Testers | email | Testers engagement + Issues |
| Founders | email | Finance + ship log |
| Advisors | email | People relationship=`advisor` |
| VC lens | org key e.g. `company` | Diligence checklist across consoles |

## Tester discount path

```
engagement + reports + hours
        ↓
deriveTesterBand()  (suggest) / admin override
        ↓
PerformanceBand
        ↓
TESTER_DISCOUNT_LADDER → discount_percent
        ↓
esi_performance_reviews.discount_percent
        ↓ (optional “record entitlement”)
esi_tester_discount_entitlements (earned)
        ↓ (future)
Stripe / checkout coupon when GA offer is confirmed in writing
```

Ladder v1 (`2026-07-v1`):

| Band | Discount |
|------|----------|
| needs_focus | 0% |
| developing | 5% |
| strong | 15% |
| exceptional | 25% |

**Not live billing yet.** Public copy already says early offers are confirmed in writing (`betaDiscountNote`). Entitlements are the ledger so we do not invent discounts later.

## Data model

- `esi_performance_cycles` — open / calibrating / closed
- `esi_performance_reviews` — unique (cycle, kind, subject_key); checklist + submission jsonb; band; calibrated
- `esi_tester_discount_entitlements` — earned → offered → redeemed / void

## APIs

- `GET /api/admin/performance` — frameworks, ladder, cycles, reviews
- `POST` actions: `create_cycle`, `upsert_review`, `suggest_tester_band`

Capability: any admin (`admin_console`) can open; writes go through the same gate for v1.

## Code map

| Piece | Path |
|-------|------|
| Laws / ladders | `lib/performance/frameworks.ts` |
| DB | `lib/db/performance.ts` |
| API | `app/api/admin/performance/route.ts` |
| UI | `components/admin/AdminPerformanceConsole.tsx` |
| Page | `app/(app)/admin/performance/page.tsx` |

## Next hardening (not this pass)

- Auto-suggest tester band from `listTesterEngagement`
- Employee packets linked to `esi_people.id`
- Stripe coupon mint when entitlement → `offered`
- Public tester-facing “your band / your future offer” page
