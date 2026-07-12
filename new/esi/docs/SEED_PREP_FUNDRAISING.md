# Seed prep — how much to raise & why

**Audience:** founder + team admins (opaque ledger at `/q8n4x2`)  
**Model version:** `2026-07-seed-v2-safe` in `lib/finance/seed-prep.ts`  
**Grounded in:** [JULY_BETA_GROWTH_PROGRAM.md](JULY_BETA_GROWTH_PROGRAM.md)

---

## Recommendation

| Stage | Ask | Valuation / instrument | Equity given up | Role |
|-------|-----|------------------------|-----------------|------|
| **Bootstrap (now)** | **~$15k** | Cash / founder | — | Cover current stack + legal pack while July beta runs |
| **Friends & family** | **~$150k** | ~$8M post-money SAFE (illustrative) | ~1.9% | Optional bridge if seed timing slips |
| **Seed** | **$2.0M** | **$20M post-money YC SAFE** | **≈10%** | ~18 months runway after July proof points |

**Thesis:** Raise seed *after* July proves paid demand, waitlist momentum, and enterprise willingness to pay — on a **YC-style post-money SAFE** ($2M / $20M ≈ 10%) — then fund product hardening and GTM, not “build from zero.”

Track **YC SAFE application status** on the Seed milestone in the ledger (`drafting` → `applied` → `interview` → `offered` → `signed` → `funded`).

---

## What you need money for

### 1. Current company burn (already paying)

Planning defaults in the ledger (refresh monthly; paste **invoice / receipt URLs** on paid lines):

| Vendor | Cadence | Actual / planning $ |
|--------|---------|---------------------|
| GoDaddy (PayPal) | yearly | **$38.80** (Venmo Jul 2026) |
| Supabase | monthly | **$25.00** (Venmo Jul 2026) |
| Vercel | monthly | **$21.75** ($21.25 + $0.50 Venmo Jul 2026) |
| Cursor | monthly | **$63.75** (Venmo Jun 2026) |
| Adobe | monthly | **$21.24** (Venmo Jul 2026) |
| Higgsfield | monthly | **$19.00** (Venmo Jul 2026) |
| GitHub Actions | monthly | **$20.00** budget / spending limit |
| Cloud authentication | monthly | **$10.00** |
| Stripe fees | usage | ~$120 early (scales with MRR) |
| Resend | monthly | **$20.00** Transactional Pro · 50k emails (cancels Aug 12, 2026) |
| Google Workspace | monthly | ~$14 planned |
| Code signing (OV) | yearly | ~$300 planned |
| Legal / contractor pack | one-time | ~$2,500 planned |
| Head Lead shares (mid-ramp) | monthly | ~$1,250 → **$2,500 at 1,000 paid** |

Most stack lines are **Venmo/card payments** — paste the receipt URL on each paid expense (and when marking Head Leads paid). The reminder is intentional.

Use **Refresh this month** on `/q8n4x2` to add current-month OPEX lines without overwriting vendors that already have a receipt this month.

**Architecture (APIs, network, Admin OS strip, all use cases):** [`COMPANY_FINANCE_ARCHITECTURE.md`](COMPANY_FINANCE_ARCHITECTURE.md).

### 2. July unit economics (proof, not the raise)

At goal (1,000 × $20):

- **$20,000** paid MRR  
- **$2,500** Head Lead share (12.5% / $2.50 per seat)  
- **$17,500** company keep before Stripe fees  

**Cash routing (same window):**

1. Beta seats pay → Stripe `invoice.paid` **auto-posts to Revenue** on the ledger.  
2. You mark Head Leads paid → **payroll OPEX** posts; paste your **payment receipt URL** when prompted.

### 3. Seed use of funds ($2.0M)

| Bucket | % | Amount | What it buys |
|--------|---|--------|--------------|
| Product & engineering | 45% | $900k | First eng capacity, OOO/desktop reliability, Chronicle |
| GTM & enterprise | 20% | $400k | Field beyond MRR-funded leads, pilots, content |
| Infra, AI & tooling | 10% | $200k | Scale Supabase/Vercel/AI as seats grow |
| Legal / ops | 5% | $100k | Entity, IP, privacy, publisher certs, SAFE counsel |
| Founder runway & buffer | 20% | $400k | Living costs + contingency |

Implied average burn if spent evenly: **~$111k/mo** over 18 months (hires ramp; early months stay leaner).

---

## Proof points before opening seed

1. **Paid beta demand** — path to / retention on 1,000 × $20 seats  
2. **Waitlist momentum** — public counter + share loop (100k → 1M story)  
3. **Enterprise pilots** — 5–15 signed or in final paperwork  
4. **Unit economics** — $20 ARPU, 12.5% lead share ($2.50), positive contribution after fees  
5. **Product proof** — OOO/desktop reliability + beta lounge retention signal  
6. **YC SAFE readiness** — application drafted; valuation/ask/% locked; counsel review  

---

## How to use the team platform

1. Apply migrations:
   - `20260709160000_company_finance.sql`
   - `20260710180000_ledger_safe_revenue.sql` (valuation / SAFE columns + `esi_company_revenue`)
   - `20260710190000_admin_finance_receipts.sql` (private bucket for receipt images)
2. Open **`/q8n4x2`** (also linked from Admin → “Open ledger”). `/finance` redirects here.  
3. Click **Apply seed-prep defaults** (confirm refresh to pull valuation, ~10% equity, YC SAFE status, refreshed monthly burn).  
4. Click **Refresh this month** when a new calendar month starts.  
5. Edit the **Seed** milestone: post-money valuation, equity %, instrument, SAFE application status, doc URL.  
6. Paste **invoice / receipt URLs** or **upload a Venmo screenshot** on expenses (and when marking Head Leads paid).  
7. Watch **Revenue** fill from Stripe as beta payments land.

---

## Ambition cases (deck / debate only)

Ledger tab **Ambition cases** (`lib/finance/ambition-raise.ts`, model `2026-07-ambition-v2`) — each scenario is detailed like the working plan (ladder, terms, use of funds, proof, comps, 5×/10× math). Does **not** replace the working plan above.

| Stage | Ask | Post-money | Equity | 5× company | 10× company |
|-------|-----|------------|--------|------------|-------------|
| **Seed** | **$20M** | **$200M** | **≈10%** | ~$1B | ~$2B |
| **Seed** | **$200M** | **$2B** | **≈10%** | ~$10B | ~$20B (Figma/Adobe-deal class) |
| **Seed** | **$500M** | **$5B** | **≈10%** | ~$25B | ~$50B |
| **Pre-seed** | **$1B** | **$10B** | **≈10%** | ~$50B | ~$100B |
| **Seed** | **$10B** | **$100B** | **≈10%** | ~$500B | ~$1T |

Return math assumes constant ~10% ownership (no further dilution). Comps (Figma ~$20B Adobe deal, Canva private marks, Autodesk/Adobe public caps) are cited per scenario.

---

## Related

- Head Lead payouts → payroll OPEX: Admin Lead pay / program miniapp  
- Opaque path constant: `lib/finance/ops-ledger-path.ts`
- Ambition scenarios: `lib/finance/ambition-raise.ts`
