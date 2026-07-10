# Seed prep — how much to raise & why

**Audience:** founder + team admins (opaque ledger at `/q8n4x2`)  
**Model version:** `2026-07-seed-v1` in `lib/finance/seed-prep.ts`  
**Grounded in:** [JULY_BETA_GROWTH_PROGRAM.md](JULY_BETA_GROWTH_PROGRAM.md)

---

## Recommendation

| Stage | Ask | Role |
|-------|-----|------|
| **Bootstrap (now)** | **~$15k** | Cover current stack + legal pack while July beta runs |
| **Friends & family** | **~$150k** | Optional bridge if seed timing slips |
| **Seed** | **$2.0M** | ~18 months runway after July proof points |

**Thesis:** Raise seed *after* July proves paid demand, waitlist momentum, and enterprise willingness to pay — then fund product hardening and GTM, not “build from zero.”

---

## What you need money for

### 1. Current company burn (already paying)

Planning defaults in the ledger (replace with invoices):

| Vendor | Cadence | Planning $ |
|--------|---------|------------|
| Domain (tryesi.com) | yearly | ~$20 |
| Supabase (Pro + 2 projects) | monthly | ~$50 |
| Vercel Pro | monthly | ~$20 |
| AI / Cursor | monthly | ~$200 |
| Stripe fees | usage | ~$80 early (scales with MRR) |
| Resend | monthly | ~$20 |
| Google Workspace | monthly | ~$14 |
| Code signing (OV) | yearly | ~$300 |
| Legal / contractor pack | one-time | ~$2,500 |
| Head Lead shares (mid-ramp) | monthly | ~$1,250 → **$2,500 at 1,000 paid** |

**Est. monthly burn today (planning):** ~$1.9k (infra + AI + mid-ramp lead share).  
Lead share at full beta is **funded from the $20 MRR**, not from seed cash.

### 2. July unit economics (proof, not the raise)

At goal (1,000 × $20):

- **$20,000** paid MRR  
- **$2,500** Head Lead share (12.5% / $2.50 per seat)  
- **$17,500** company keep before Stripe fees  

That is traction for the seed narrative. It is not enough alone to hire a full post-seed team for 18 months.

### 3. Seed use of funds ($2.0M)

| Bucket | % | Amount | What it buys |
|--------|---|--------|--------------|
| Product & engineering | 45% | $900k | First eng capacity, OOO/desktop reliability, Chronicle |
| GTM & enterprise | 20% | $400k | Field beyond MRR-funded leads, pilots, content |
| Infra, AI & tooling | 10% | $200k | Scale Supabase/Vercel/AI as seats grow |
| Legal / ops | 5% | $100k | Entity, IP, privacy, publisher certs |
| Founder runway & buffer | 20% | $400k | Living costs + contingency |

Implied average burn if spent evenly: **~$111k/mo** over 18 months (hires ramp; early months stay leaner).

---

## Proof points before opening seed

1. **Paid beta demand** — path to / retention on 1,000 × $20 seats  
2. **Waitlist momentum** — public counter + share loop (100k → 1M story)  
3. **Enterprise pilots** — 5–15 signed or in final paperwork  
4. **Unit economics** — $20 ARPU, 12.5% lead share ($2.50), positive contribution after fees  
5. **Product proof** — OOO/desktop reliability + beta lounge retention signal  

---

## How to use the team platform

1. Apply migration `20260709160000_company_finance.sql` if not already.  
2. Open **`/q8n4x2`** (also linked from Admin → “Open ledger”). `/finance` redirects here.  
3. Click **Apply seed-prep defaults** (fills burn + raise ladder; overwrites $0 / refreshes planning rows).  
4. Edit each expense to match **real invoices**.  
5. Update **Raised** on milestones as capital lands.  
6. Use the **Seed prep** panel for deck numbers; keep the ledger as the live source of truth.

---

## Live URLs

- Production (after promote): `https://tryesi.com/q8n4x2`
- Admin beta: `https://p4x2q8.tryesi.com/q8n4x2`
- Test: `https://esi-test.vercel.app/q8n4x2`

Sign in with an `ESI_ADMIN_EMAILS` / team-admin account. Non-admins see Restricted.

---

## What this is not

- Not a priced cap table or SAFE template.  
- Not tax/accounting software.  
- Planning defaults will diverge from invoices — always prefer the ledger over this doc once you edit amounts.
