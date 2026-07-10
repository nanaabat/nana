# Esi July Beta Growth Program

**Goal (July 2026):** 1,000 paying beta customers · 1,000,000 waitlist · company pilot contracts.

This program is both **product beta** and **go-to-market**. Paid seats fund the product and the field team. The waitlist is the public marketing engine. Enterprise pilots are a separate close track.

Related systems already in the repo:

- Paid beta Stripe + invites — [`esi-paid-beta-stripe-setup.md`](esi-paid-beta-stripe-setup.md)
- Intro scheduling — [`beta-intro-scheduler.md`](beta-intro-scheduler.md)
- Surfaces: `/beta`, `/beta-leads` (Head Lead apply), `/beta-lounge`, `/waitlist`, `/pricing`, `/checkout`, `/enterprise`
- Head Lead contract brief — [`HEAD_BETA_LEAD_CONTRACT_BRIEF.md`](HEAD_BETA_LEAD_CONTRACT_BRIEF.md)

---

## 1. Strategy in one paragraph

Sell **scarce paid access** ($20/mo, capped at 1,000 July seats). Train **10 Head Beta Leads** who each own a pod of ~100 paying members. Leads recruit, onboard, and coach; **their pay is a cut of each recruit’s $20** (**$2.50/person → $250 at a full pod**). Those 1,000 paid betas then drive the **viral waitlist toward 1M**. You host **cohort calls and AMAs** so all 1,000 hear from you without 1,000 private meetings. Company contracts run on a parallel calendar with finder fees for lead intros.

**Compressed launch:** hire 10 leads in **2 days** → train **~1 week** → they recruit starting the **following week**. Public apply page: [`/beta-leads`](/beta-leads).

---

## 2. Three lanes

| Lane | Goal | Offer | Who sells it |
|------|------|--------|--------------|
| **A — Paid beta** | 1,000 seats | Invite + $20/mo, lounge, founder cohorts | Head Leads + you |
| **B — Waitlist** | 1,000,000 | Free rank / share-to-climb / early news | Every user + content |
| **C — Company** | 5–15 pilots | Firm / school / studio contract | You close; leads intro |

**Marketing logic**

- Paid cap + public counter = scarcity.
- Huge waitlist = social proof for press and enterprise decks.
- Paying users give better feedback than free tire-kickers.
- Named Head Leads = human distribution channel (not ads-only).

---

## 3. People pyramid

```
You (founder)
 └── 10 Head Beta Leads  (train once, then they scale)
      └── ~99 paying members each  →  1,000 total paid
           └── waitlist invites minted by every paid member → 1M
```

| Role | Count | Responsibility | July time |
|------|-------|----------------|-----------|
| Founder | 1 | Train leads, host AMAs/cohorts, close enterprise | Full time |
| Head Beta Lead | 10 | Recruit, onboard, coach pod, file feedback | Train 4–6 hrs/day; then 6–8 hrs/day (cap 40–50 hrs/wk) |
| Paid beta | 990 (+ 10 leads) | Use product, feedback, share waitlist | Normal use |
| Waitlist | 1M | Share, climb, convert later | Passive |

### Talking to 1,000 people (without burning out)

Do **not** schedule 1,000 × 15-min 1:1s (~250 hours).

| Format | Coverage |
|--------|----------|
| Cohort kickoffs (50 people) | 20 sessions → everyone once |
| Weekly founder AMA | All paid + recorded |
| Daily lead huddle | You ↔ 10 leads |
| Selective 1:1 | Stuck leads + enterprise only |

**Promise to members:** every paid July beta hears you live at least once.

---

## 4. Head Beta Lead program

### Hire / select (Week 1)

Criteria: already in architecture / design / Rhino-adjacent networks; can recruit; reliable on camera; OK with contractor agreement.

Deliverables for each lead:

1. Signed July contractor agreement (hours cap, one-level referral only, no multi-level).
2. Personal invite code cohort (e.g. `HBL-01-…`).
3. Pod calendar + lounge channel.
4. Weekly feedback digest template.

### Training (first 3 days)

| Day | Agenda |
|-----|--------|
| 1 | Product walkthrough, billing/invite flow, lounge, legal/beta agreement |
| 2 | Pitch script, objection handling, waitlist share loop, CRM sheet |
| 3 | Shadow a founder cohort call; run a practice pod standup |

### Ongoing duties

- Daily standup with founder (20 min).
- Recruit toward pod quota (~100 paid including self).
- Host pod office hours / onboarding.
- Log hours; attribute every paid seat to a lead code.
- Escalate enterprise intros to you.

---

## 5. Compensation — $2.50 from each $20 (chosen rate)

**Why $2.50 over $2:** At the hours you are asking (training week + 6–8 hrs/day recruit sprint), **$2 → $200/mo at a full pod** is too thin and will hurt hiring quality. **$2.50 → $250/mo** is the better default: still simple, still mostly margin to Esi ($17.50), and close to the earlier ~$300 target without over-promising. Use **$3** only if you need a stronger hiring hook in the first 48 hours.

| Split of each $20 | Amount | % |
|-------------------|--------|---|
| **Head Lead** (who attributed the seat) | **$2.50** | 12.5% |
| **Esi** (product, fees, ops) | **$17.50** | 87.5% |

**Per-lead math**

| Active recruits on their code | Lead pay / mo |
|-------------------------------|---------------|
| 25 | $62.50 |
| 50 | $125 |
| 75 | $187.50 |
| **100 (full pod)** | **$250** |

**Company-wide at goal**

- 1,000 × $20 = **$20,000** paid MRR  
- 10 leads × $250 = **$2,500** field pay  
- Esi keeps **$17,500** before Stripe fees  

**Rules**

- One level only (lead → member). No pay on other leads’ recruits.
- Pay only while the recruit’s subscription is **active**.
- Weekly or biweekly payouts; clawback if refund/chargeback within 14 days.
- Lead’s own $20 seat does **not** pay a self-cut.
- Enterprise finder fee stays separate: **5% of first invoice**.
- Hours are expected for coaching quality; **pay is results-based**, not an hourly wage. Put that in the contract.

**Contracts (48-hour hire)**

- Term sheet + Harvey/Juro prompt: [`HEAD_BETA_LEAD_CONTRACT_BRIEF.md`](HEAD_BETA_LEAD_CONTRACT_BRIEF.md)
- Harvey is enterprise legal AI (usually via a law firm) — best for drafting/review if counsel has it.
- Fast self-serve: Juro or PandaDoc template + DocuSign; paste the brief into the generator.

---

## 5b. Hire → train → recruit (your 2-day / 1-week plan)

| Phase | When | Goal |
|-------|------|------|
| **Hire** | Days 1–2 | Contract all 10 leads via [/beta-leads](/beta-leads) |
| **Train** | Days 3–9 | 4–6 hrs/day — product, pitch, lounge, limits, certification |
| **Recruit** | Week 2+ | 6–8 hrs/day (cap 40–50 hrs/wk) — fill pods toward 1,000 |

### Training week (hours on the calendar)

| Day | Hours | Focus |
|-----|-------|--------|
| Day 3 Mon | ~5 | Product, billing, invite codes, pitch script; homework: 40 warm contacts |
| Day 4 Tue | ~5 | Demo practice, waitlist loop, shadow founder kickoff |
| Day 5 Wed | ~4 | AMA shadow, feedback digest, **account limits**, soft warm outreach |
| Day 6 Thu | ~5 | Pod office hours roleplay, enterprise intro rules, certification checklist |
| Day 7–9 | 3–4 / day | Finish certification; warm list ready; Monday go-live |

**Account limits leads must explain:** $20 invite-gated beta; fair use ([/legal/usage-limits](/legal/usage-limits)); pod cap 100; support = lead first, enterprise = founder only.

Full public copy of commitment + schedule lives on **`/beta-leads`**.

---

## 6. Internal company calendar

**One shared calendar** (Google Workspace or Microsoft 365) named e.g. `Esi July Beta`.

### Invite lists

| Calendar / list | Members |
|-----------------|--------|
| `Esi-Company` | Core team |
| `Esi-Head-Leads` | You + 10 leads |
| `Esi-Paid-Beta` | All 1,000 (or cohort sub-calendars of 50) |
| `Esi-Enterprise` | You + ops; leads as optional |

### Recurring events (seed these on day 1)

| When | Invite | Event |
|------|--------|--------|
| Daily 9:00 ET | Head Leads | Standup — seats, blockers, invites |
| Daily 12:00 & 18:00 ET | Rotating lead host | Public office hours |
| Mon & Thu | Cohort of 50 | Founder kickoff / walkthrough |
| Wed | All paid | Founder AMA (record) |
| Fri | Company + leads | Metrics + enterprise pipeline |
| Ad hoc | Enterprise | Demo from contact-sales |

Use the existing in-house beta intro scheduler for **applicant → accept → invite code** ([`beta-intro-scheduler.md`](beta-intro-scheduler.md)); Head Lead pod calls can reuse the same slot machinery or a dedicated lead calendar.

---

## 7. Waitlist → 1M (marketing engine)

Mechanics to ship or emphasize:

1. **Public counter** on marketing site (paid seats left + waitlist size).
2. **Share-to-climb** — each referral bumps waitlist rank.
3. **Paid betas mint N waitlist invites** (status + distribution).
4. **Weekly content drops** from AMA clips / Rhino demos.
5. **Lead-of-the-week** spotlight (names the field team publicly).
6. **Press angle** at 100k / 500k / 1M milestones.

Funnel target path (cumulative waitlist):

| Week | Waitlist | Paid seats |
|------|----------|------------|
| 1 | 50k | 80 |
| 2 | 180k | 220 |
| 3 | 450k | 520 |
| 4 | 1M | 1,000 |

---

## 8. Company contracts lane

- Leads may **intro** only; you **demo and close**.
- Offer: time-boxed pilot (seats + support + feedback cadence), not the $20 consumer beta.
- Tracker columns: company, intro lead, stage, next meeting, ARR/pilot fee, signed date.
- Finder fee: **5% of first invoice** after signature.
- July target: **5–15 signed pilots** (quality over volume).

---

## 9. Tracking & management

| Metric | Owner | Source |
|--------|-------|--------|
| Active paid subs / MRR | You | `GET /api/admin/beta-metrics` |
| Seats by lead code | Ops | Invite `cohort_id` / lead attribution sheet |
| Hours logged | Leads | Timesheet form → weekly pay |
| Bounties / lead share owed | Ops | Sheet: seat → lead → active? → × $2.50 |
| Waitlist count | Growth | `/waitlist` analytics |
| Cohort attendance | Leads | Calendar RSVP |
| Enterprise pipeline | You | CRM + calendar |
| Feedback volume | Leads | Lounge + weekly digest |

**Weekly scoreboard (Fri):** seats closed vs quota · waitlist delta · lead share burn (recruits × $2.50) · enterprise stage moves · top 3 product issues from pods.

---

## 10. Week-by-week

### Days 1–2 — Hire (→ 10 contracted leads)

- [ ] Publish [/beta-leads](/beta-leads); share with shortlist.
- [ ] Batch 30-min screens; send contract (see contract brief) + calendar same day.
- [ ] Issue `HBL-01` … `HBL-10` invite cohorts.
- [ ] Attribution sheet: `active_recruits × $2.50`.

### Days 3–9 — Train (→ certified to recruit)

- [ ] Run training calendar (product → pitch → limits → certification).
- [ ] Each lead: 40+ warm contacts listed.
- [ ] Shared July calendar live; daily standup on the books.

### Week 2+ — Recruit (→ paid seats + waitlist)

- [ ] Leads go live; public “1,000 July seats” + waitlist loop.
- [ ] First founder cohort call on the calendar.
- [ ] Soft launch through leads’ networks.

### Week 2 — Pods live (→ 220 paid, 180k waitlist)

- [ ] Each lead at ≥20 paid in pod.
- [ ] Daily office hours staffed.
- [ ] Content blast from first AMA.
- [ ] Enterprise: ≥8 demos booked.

### Week 3 — Mid push (→ 520 paid, 450k waitlist)

- [ ] Public counter / PR at mid milestones.
- [ ] Reallocate underperforming lead territories.
- [ ] ≥3 pilots signed.

### Week 4 — Close (→ 1,000 paid, 1M waitlist)

- [ ] Fill remaining seats; waitlist surge campaigns.
- [ ] Final AMA; collect NPS / feedback pack.
- [ ] Pay final July lead shares; decide August lead renewals.
- [ ] 5–15 pilots signed or in final paperwork.

---

## 11. Legal / ops checklist (before scale)

- [ ] Beta agreement + privacy current on `/legal/*`
- [ ] Contractor agreements for Head Leads (IP, hours, one-level referral, tax forms)
- [ ] Stripe live price + statement descriptor **ESI BETA**
- [ ] Refund / chargeback policy for lead-share clawbacks
- [ ] No claims that imply employment, hourly wage, or multi-level income guarantees

---

## 12. Build follow-ups (product)

Done / in progress:

1. Lead attribution via invite `cohort_id` (HBL-01 …) — wired at checkout.
2. Admin **Lead pay** tab: seats per lead, accrue × $2.50, mark paid → payroll OPEX — see [`HEAD_LEAD_PAYOUTS.md`](HEAD_LEAD_PAYOUTS.md).
3. Public Head Lead page: `/beta-leads`.

Still open:

4. Public July campaign page (seats remaining + waitlist CTA).
5. Calendar ICS export for Head Lead events.
6. Waitlist share-to-climb + paid-user invite minting.
7. Stripe Connect / automated ACH to leads (today: manual pay + expense post).

---

## North star

**July is a campaign, not a forever org chart.** Prove: paid demand, viral waitlist, a trainable field team, and enterprise willingness to pay. August keeps the best leads and graduates the beta into the next pricing stage.
