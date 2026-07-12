# Performance console — architecture

**Route:** `/admin/performance`  
**Migrations:** `20260715180000_performance_console.sql`, `20260715200000_performance_calibration.sql`  
**Framework code:** `lib/performance/frameworks.ts` (Esi Laws + ladder version in git)

## Why this exists

People Ops needs a system of record for **cycles, written packets, checklists, calibration, bands, and tester discount entitlements**. Reviews enforce **Esi Laws**, not vibes.

## Esi Laws (company-wide)

| Law | What the product does |
|-----|------------------------|
| Great product | Packets ask for outcomes that change the product, not busywork |
| Simple, not complex | Employee/founder prompts require "what we said no to" |
| Own the core | Ownership checklist + "what I own" required before calibration |
| Stewards + rest | Capacity honesty on employee/founder checklists |
| Truth in writing | Required narrative fields before calibration |
| Impact, not activity | Hard-artifact prompts (ship, bugs, raises, intros) |
| Neighbors + rewards | Second reader (`calibrated_by`) + published ladder; no surprise discounts |
| Admit and follow | Founder "doors opened / closed"; VC honest miss; kill stuck bets |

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
PerformanceBand (provisional)
        ↓
written packet + checklist + second reader
        ↓
calibrated = true
        ↓
TESTER_DISCOUNT_LADDER → discount_percent
        ↓
esi_tester_discount_entitlements (earned, ladder_version stamped)
        ↓ (future)
Stripe / checkout coupon when GA offer is confirmed in writing
```

Ladder `2026-07-v1`:

| Band | Discount |
|------|----------|
| needs_focus | 0% |
| developing | 5% |
| strong | 15% |
| exceptional | 25% |

**Not live billing yet.** Entitlements are the ledger so we do not invent discounts later.

## Data model

- `esi_performance_cycles`: open / calibrating / closed
- `esi_performance_reviews`: unique (cycle, kind, subject_key); checklist + submission jsonb; band; calibrated; calibrated_by
- `esi_tester_discount_entitlements`: earned → offered → redeemed / void (+ ladder_version)

## APIs

- `GET /api/admin/performance`: frameworks, laws, ladder, ladder_version, cycles, reviews, entitlements
- `POST` actions: `create_cycle`, `upsert_review`, `set_cycle_status`, `delete_review`, `suggest_tester_band`

`upsert_review` rejects calibration / discount recording when the packet is incomplete or second reader is missing / same as author.

Capability: any admin (`admin_console`) can open; writes go through the same gate for v1.

## Code map

| Piece | Path |
|-------|------|
| Laws / ladders / validation | `lib/performance/frameworks.ts` |
| DB | `lib/db/performance.ts` |
| API | `app/api/admin/performance/route.ts` |
| UI | `components/admin/AdminPerformanceConsole.tsx` |

## Founder sources appendix (private)

Not shown in Admin. Internal map only:

| Esi Law | Vocation theme | Craft theme |
|---------|----------------|-------------|
| Great product | Work as stewardship / fruit | Product over process |
| Simple, not complex | Wisdom, few priorities | Focus / say no |
| Own the core | Faithful with what is entrusted | Clear ownership |
| Stewards + rest | Excellence with Sabbath limits | No burnout theater |
| Truth in writing | Let your yes be yes | Written packets |
| Impact, not activity | Fruit of the tree | Hard artifacts |
| Neighbors + rewards | Golden Rule; just wages | Calibration + published ladder |
| Admit and follow | Humility; open and closed doors | Self-honesty + change |
