# Esi Paid Beta — $20/month, No Free Tier

**Status:** Pre-revenue validation · Company not yet incorporated · Invite-only · Not a public launch  

This document spells out **what we are doing, why, what we build, what we tell users, and what legal minimums apply** — honestly.

Related: [Esi Pilot Product](esi-pilot-product.md) · [Pilot Readiness Tests](pilot-readiness-tests.md) · [ADR-012](decisions/012-vault-binding-and-esi.md)

---

## 1. What we are doing (plain language)

We are running a **paid, invite-only beta** of Esi + OOO for Rhino:

| Decision | Choice |
|----------|--------|
| **Price** | **$20 USD / month**, recurring |
| **Free tier** | **None** — no free testing, no free version |
| **Access** | **Invite code required** to sign up; pay before use |
| **Stage** | **Beta** — features break, data may be reset, no SLA |
| **Company** | **Not incorporated yet** — operating pre-revenue; will form entity before scale/public launch |
| **Purpose (internal)** | (1) Prove people **pay and renew** because they believe in the product (2) Fund hosting and development (3) Produce **honest metrics** for future investors |

**What we tell users (external):** Early-access beta for design history in Rhino. $20/month supports ongoing development. Features evolve; give feedback. Cancel anytime.

**What we do not tell users in marketing:** “Fund our hires” as primary pitch — true internally, but lead with **product value** (time machine, exact Land, branches).

---

## 2. What success looks like (metrics that matter)

### For product belief (renewal = validation)

| Metric | Definition | “Belief” signal |
|--------|------------|-----------------|
| **Paid activation** | Paid → connected Rhino → ≥1 record in 7 days | They use it, not just buy |
| **Month-2 renewal rate** | % of cohort still paying after first renewal | **Core investor metric** |
| **Month-3 renewal rate** | Same at 90 days | Stickiness |
| **Voluntary churn reason** | Exit survey (optional) | Why they left |
| **Land trust** | `land.wrong_reported` = 0 critical | Without trust, renewals die |

### For habit (they need the product)

| Metric | Definition |
|--------|------------|
| **WAU / paid seat** | Active ≥1 session/week |
| **History opens / session** | Panel opened |
| **Lands / session** | Time travel used |
| **Top commands** | What we must capture well |

### For investors (honest pre-revenue deck)

Report only what you can defend:

| Metric | Notes |
|--------|-------|
| **MRR** | Paying subs × $20 (gross) |
| **Net after Stripe** | ~$19.12/sub before tax (2.9% + $0.30 US cards) |
| **Paying customers** | Count |
| **Logo churn** | Cancellations / starting cohort |
| **NRR** | Later, when upgrades exist; beta may be flat $20 |
| **Cohort retention curve** | Month 0 → 1 → 2 → 3 |
| **Activation rate** | Paid → first meaningful session |
| **Qualitative** | 2–3 quoted tester stories (with permission) |

**Be honest in investor materials:** “Paid beta, N=__ , __% month-2 retention, pre-incorporation, not GAAP audited.”

---

## 3. User journey (what we build)

```
Invite code (you issue)
    → Esi sign-up
    → Stripe Checkout ($20/mo + tax via Stripe Tax when enabled)
    → Payment success webhook → account ACTIVE
    → Download OOO for Rhino + connect to hosted project
    → Use (capture, Land, branches per MVP 1)
    → Analytics events stream
    → Renew or cancel (Stripe Customer Portal)
```

**No payment = no access.** No 14-day free trial unless you explicitly add one later (currently: **none**).

---

## 4. What to build (engineering checklist)

### A. Esi platform

| # | Feature | Priority |
|---|---------|----------|
| A1 | Invite codes: create, redeem once, revoke, cohort tag | P0 |
| A2 | Sign-up gated on valid code + **paid** subscription | P0 |
| A3 | Hosted OOO Core + JWT on all API calls | P0 |
| A4 | Timeline UI (same chronicle as Rhino) | P0 |
| A5 | Stripe Checkout session → create/link Customer | P0 |
| A6 | Webhooks → `subscription_active` / `past_due` / `canceled` | P0 |
| A7 | Customer Portal link (cancel, update card) | P0 |
| A8 | Kill: revoke code + cancel sub → API 403 | P0 |
| A9 | Version thumbnails (VersionCard) | P1 |
| A10 | Video replay export | P2 (after trust) |
| A11 | Public profile + paywall | **Defer** — not beta scope |

### B. Rhino connector

| # | Feature | Priority |
|---|---------|----------|
| B1 | Connect requires valid Esi session / token | P0 |
| B2 | Block connect if subscription not active | P0 |
| B3 | Analytics emit: connect, record, land, branch | P0 |
| B4 | `land.wrong_reported` command or panel button | P0 |

### C. Analytics pipeline

| # | Feature | Priority |
|---|---------|----------|
| C1 | `analytics_events` table (user_id, event, props, ts) | P0 |
| C2 | Events listed in §5 below | P0 |
| C3 | Internal dashboard: MRR, churn, activation, commands | P0 |
| C4 | Weekly cohort export (CSV) for investor updates | P1 |
| C5 | No mesh/record bodies in events | P0 |

### D. Stripe (test → live)

| # | Step |
|---|------|
| D1 | Account (Individual/solo acceptable pre-LLC — see §6) |
| D2 | Product: **Esi Beta Access** |
| D3 | Price: **$20/month** recurring |
| D4 | Stripe Tax: enable when accountant confirms (see §6) |
| D5 | Checkout: success URL → “Install Rhino plugin” |
| D6 | Webhooks: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted` |
| D7 | Test cards → one live $20 charge → refund |
| D8 | Statement descriptor: **ESI BETA** (max 22 chars) |

---

## 5. Analytics event catalog (paid beta)

Every event includes: `user_id`, `cohort_id`, `invite_code_id`, `subscription_status`, `timestamp`, `connector=rhino`.

### Subscription & revenue (from Stripe + mirror)

| Event | Source | Use |
|-------|--------|-----|
| `beta.checkout.started` | Esi | Funnel |
| `beta.checkout.completed` | Stripe webhook | Conversion |
| `beta.subscription.renewed` | Stripe webhook | **Retention** |
| `beta.subscription.payment_failed` | Stripe webhook | Risk |
| `beta.subscription.canceled` | Stripe webhook + optional survey | Churn |
| `beta.subscription.past_due` | Stripe webhook | Recovery |

### Product (from connector)

| Event | Use |
|-------|-----|
| `connect.succeeded` / `connect.failed` | Activation |
| `session.duration_minutes` | Engagement |
| `record.submitted` + `command` | Command love |
| `land.completed` + `ok` + `duration_ms` | Trust |
| `land.wrong_reported` | **Stop-ship if spikes** |
| `history.panel.opened` | Habit |
| `branch.forked` / `branch.merged` | Advanced use |

### Derived weekly metrics (dashboard)

- Paid seats  
- Activation rate (paid → connect within 7d)  
- WAU / paid seat  
- Lands per WAU  
- Top 10 commands  
- Month-1 / Month-2 retention %  
- Gross MRR, estimated net MRR  

---

## 6. Legal & honesty (pre-incorporation)

**This is not legal advice.** Consult a lawyer before first paid tester. Minimum honest setup:

### What we are (tell users in Beta Agreement)

- **Pre-revenue startup** in beta; **not** a finished public product  
- **No corporation yet** — charges may appear under **[founder name / DBA]** on card statement until entity formed  
- Service **may change, break, or end**; projects may require export before shutdown  
- **No guarantee** of perfect geometry — we work toward exact Land; report issues  
- **Cancel anytime** via account billing page  

### Documents to publish (before first charge)

| Document | Purpose |
|----------|---------|
| **Beta Tester Agreement** | Access rules, beta risks, limitation of liability, arbitration/governing law (lawyer draft) |
| **Privacy Policy** | Data collected: account, payment via Stripe, usage analytics, project metadata; not selling data |
| **Billing & Cancellation** | $20/mo auto-renew, tax added at checkout, how to cancel, refund policy (pick one: 7-day refund or no refunds after 48h — **state clearly**) |

Links must appear on: sign-up page, Stripe Checkout, Esi footer.

### Stripe account without LLC

- Common path: **Stripe Individual** (sole proprietor) using founder SSN + personal bank  
- **Form LLC later** → migrate Stripe to business account  
- **Do not** claim “Esi Inc.” if not incorporated  

### Sales tax

- **Stripe Tax** recommended once you charge; rates vary by buyer location  
- Pre-revenue + small N may still create obligations — **one hour with accountant** before live charges  
- Massachusetts / student buyers: ask specifically  

### Refunds & chargebacks

- Clear cancel path → fewer chargebacks  
- Policy example: *“Full refund within 7 days of first charge if you have not connected Rhino; otherwise contact support.”*  

### Research / GSD

- If using data for research or course partnership: **disclose in Privacy Policy**; IRB if required  
- Paid beta ≠ official Harvard/GSD product unless partnered — **do not imply** without permission  

### Investor honesty

- Report **gross MRR**, **paying user count**, **retention cohorts**, **known limitations** (beta, small N, selection bias from invite-only)  
- Do not inflate “revenue” with annualized fantasy without churn  

---

## 7. What we tell testers (copy blocks)

### Sign-up page

> **Esi Beta — Early access**  
> Design history for Rhino: travel your model’s timeline and land on any moment.  
> **$20/month** · Invite code required · Cancel anytime  
> This is a **beta**: features change, and we need your feedback.  
> By subscribing you agree to the [Beta Agreement] and [Privacy Policy].

### After payment

> You’re in. Install **OOO for Rhino**, connect to your project, and model normally — history builds automatically.  
> Open the History panel to travel time. Report anything that doesn’t land exactly.

### Cancellation

> Cancel in **Account → Billing**. Access continues until period end, then connect is disabled.

---

## 8. What we defer (honest scope cut)

| Deferred | Why |
|----------|-----|
| Public portfolio / video storefront | Distraction from trust + renewal |
| Free tier | Explicit product decision |
| LLC in day-one stack | Form when revenue + lawyer say so — **before** large cohort |
| Multi-seat / team billing | Beta is solo |
| Marketplace / creator payouts | Post product-market fit |

---

## 9. Launch gates (do not charge until)

| Gate | Status |
|------|--------|
| `OooSelfTest` ALL PASS | Required |
| 1E persist verified | Required |
| 1F trust on you + 1–2 paid friends (dogfood) | Required |
| Hosted Core + JWT | Required |
| Stripe test flow end-to-end | Required |
| Beta Agreement + Privacy live | Required |
| Analytics dashboard live | Required |
| Accountant/tax: 30-min review | Strongly recommended |

**First paid cohort:** start with **5–10** invites, watch month-2 renewal before scaling to 50.

---

## 10. Implementation order (build this)

```
Week 1  Invite codes + Stripe Checkout + webhooks + block unpaid connect
Week 2  Analytics events + internal dashboard (MRR, retention, commands)
Week 3  Lawyer-reviewed Beta Agreement + Privacy + live Checkout copy
Week 4  5 paid testers → watch renewal + land.wrong_reported
```

OOO engine team continues: **1F trust**, marriage on real branches, Esi Timeline parity (Gate 4).

---

## 11. Single-page summary for the team

| Question | Answer |
|----------|--------|
| Price? | $20/mo, no free tier |
| Who gets in? | Invite code + paid subscription only |
| Public launch? | **No** — paid beta |
| Company? | Not yet — Stripe Individual OK short-term; form LLC before scale |
| Why charge? | Renewal = belief signal; funds hosting; honest pre-revenue metrics |
| What to build first? | Paywall + webhooks + analytics + legal minimum |
| What not to build yet? | Public profiles, video store, free tier |
| Investor metric? | Month-2 renewal %, MRR, activation, trust (zero wrong landings) |

---

## Appendix A — Beta Agreement outline (for lawyer)

1. Beta nature; no SLA; service may change  
2. $20/month subscription; auto-renew; cancel via portal  
3. Acceptable use; no illegal content in shared projects  
4. Privacy reference; analytics collection  
5. Limitation of liability; beta “as is”  
6. Data on termination; export responsibility  
7. Governing law; dispute resolution  
8. Age 18+ (or parental consent if allowing minors — **decide**)  
9. Not employment, not university course credit unless separate agreement  

## Appendix B — Stripe webhook → Esi state

```
checkout.session.completed     → subscription_active, provision project
invoice.paid                   → extend active period
invoice.payment_failed         → past_due, grace 3 days, email user
customer.subscription.deleted  → canceled, disable connect, keep data X days
```
