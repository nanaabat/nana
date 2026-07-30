# Head Lead payout system

Pays Head Beta Leads **$2.50 from each recruit’s $20** while the subscription is active. Ties into company Finance as **payroll OPEX**.

## How money moves

```
Member pays $20/mo (Stripe)
  → invite_codes.cohort_id = HBL-01 (etc.)
  → user_subscriptions.invite_code_id
  → Stripe invoice.paid → esi_company_revenue (beta cash in)
  → Admin “Accrue this month” snapshots active recruits × $2.50
  → status: releasable (as_you_go) OR held until pod = 100 (pod_complete)
  → “Mark paid” → Venmo/ACH/etc. + esi_company_expenses (category: payroll)
       · optional invoice_url = payment receipt
```

| Split | Amount |
|-------|--------|
| Lead | $2.50 (12.5%) |
| Esi | $17.50 (87.5%) |
| Full pod (100) | $250/mo to that lead |
| 1,000 seats | $2,500 lead share · $17,500 company keep (before Stripe fees) |

## Payout policies

| Policy | When they receive money |
|--------|-------------------------|
| **as_you_go** (default) | Each month’s accrual is **releasable** immediately — pay weekly/biweekly from the ledger |
| **pod_complete** | Accrual is **held** until that lead has ≥100 active attributed recruits, then releasable |

Both still **earn** $2.50 per active recruit every month. The policy only controls **when cash goes out**.

## Setup checklist

1. Apply migrations: `head_lead_payouts`, `head_lead_applications`, `head_lead_screening_booking`, `head_lead_accept_provision`
2. Applicants apply on `/beta-leads` (screening slot on the in-house calendar + commitments)
3. Admin → **Applications → Head Leads** → Mark reviewing / Accept / Decline
4. **Accept** auto-provisions: next free `HBL-01`…`HBL-10` roster row, invite **pool** (100 codes), contract email. Leads send codes **one at a time** from `/lead` (recruit email → we email that person one code). Bulk list email is admin opt-in only.
5. Members checkout with those codes (existing Stripe flow) → attribution via `invite_codes.cohort_id`
6. Lead or admin can **revoke** unused codes; redeemed seats stay.
7. Weekly: **Accrue this month** → **Mark paid** for releasable rows (paste receipt URL when prompted)
8. `/q8n4x2` shows **Revenue** (Stripe) and **payroll Expenses** (mark paid) automatically

Manual `POST /api/admin/head-leads` create remains for edge cases (no application row).

Pay framing: public sells “get paid to train a pod of testers.” Private portal: `$2.50` is coaching-time pay per person managed / month — not a cut of their $20.

## APIs

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/head-leads` | Dashboard (live pods + ledger + budget totals) |
| POST | `/api/admin/head-leads` | `{ lead: {...} }` create · `{ action: "accrue" }` · `{ action: "update", id, patch }` |
| POST | `/api/admin/head-leads/payouts/:id/pay` | Mark paid + post payroll expense (`force: true` overrides held) |
| POST | `/api/admin/head-lead-applications/:id` | `{ action: "mark_reviewing" \| "accept" \| "decline" \| "resend_onboarding" \| "resend_agreement" \| "resend_codes" \| "revoke_unused_codes" }` |
| GET/POST | `/api/lead/invites` | List sent codes · `{ action: "send", email }` · `{ action: "revoke", invite_id }` |

## Budget / OPEX link

- Seed prep burn includes a planned **Head Beta Lead shares** payroll line (`lib/finance/seed-prep.ts`) at $2.50 economics.
- Every **Mark paid** creates a real `esi_company_expenses` row (`category: payroll`, `status: paid`, optional `invoice_url` receipt) so monthly burn and runway stay honest.
- Every beta **Stripe invoice.paid** creates an `esi_company_revenue` row (idempotent on invoice id) so inflows land when you start paying leads.
- Lead share is **funded from beta MRR**, not from seed cash — seed cash covers infra, legal, and GTM beyond the MRR-funded field team.

## Related

- Program: [`JULY_BETA_GROWTH_PROGRAM.md`](JULY_BETA_GROWTH_PROGRAM.md)
- Contract brief: [`HEAD_BETA_LEAD_CONTRACT_BRIEF.md`](HEAD_BETA_LEAD_CONTRACT_BRIEF.md)
- Public apply: `/beta-leads`
- Stripe beta: [`esi-paid-beta-stripe-setup.md`](esi-paid-beta-stripe-setup.md)
