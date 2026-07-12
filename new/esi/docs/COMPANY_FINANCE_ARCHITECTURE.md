# Company finance — architecture, network, APIs, use cases

**Audience:** founders + team admins with `company_finance`  
**Surfaces:** Admin OS summary strip (`/admin`) · opaque ledger (`/q8n4x2`) · auto-posters (Stripe, Head Lead pay)  
**As of:** 2026-07

This is the single map of how company money moves through Esi: what to think about, what each API does, and every operator use case end-to-end.

---

## 1. Product shape (two surfaces, one ledger)

| Surface | URL | Job |
|---------|-----|-----|
| **Portfolio dashboard strip** | `/dashboard` (admins with `company_finance` only) | Same burn/runway/dues glance on the main app dashboard. Regular users never see it (server-gated). |
| **Admin OS strip** | `/admin` (every tab, if you have `company_finance`) | Same strip inside the internal console. Link out to ledger. |
| **Ops ledger** | `/q8n4x2` (legacy `/finance` redirects here) | Full CRUD: expenses, revenue, fundraising, receipts, seed-prep seed/refresh. |
| **Beta program overview** | `/admin?tab=beta_program` | *Program* unit economics (MRR, lead share) — **not** company OPEX. Payroll still posts into the ledger when marked paid. |

**Rule:** Program scoreboards ≠ company burn. Never mix Head Lead “company keep” with Resend/Supabase OPEX in the same mental model.

```mermaid
flowchart LR
  subgraph os [Admin OS /admin]
    Strip[AdminFinanceSummary]
    Tabs[Analytics People Beta IssueCare…]
  end

  subgraph ledger [/q8n4x2 OpsLedger]
    Exp[Expenses]
    Rev[Revenue]
    Raise[Fundraising / SAFE]
    Rcpt[Receipts]
  end

  subgraph auto [Server auto-posters]
    Stripe[Stripe invoice.paid]
    Payout[markPayoutPaid payroll]
  end

  Strip -->|GET /api/finance?view=summary| API[/api/finance]
  ledger --> API
  Stripe --> RevDB[(esi_company_revenue)]
  Payout --> ExpDB[(esi_company_expenses)]
  API --> ExpDB
  API --> RevDB
  API --> MilDB[(esi_fundraising_milestones)]
```

---

## 2. What you need to think about (checklist)

### Money truth

1. **Status semantics** — `planned` (not yet committed) · `due` (confirmed bill, receipt pending) · `paid` (charged + preferably receipt URL) · `canceled` (ended, e.g. Resend after Aug 12).
2. **Burn math** — Only `paid` + `due` count toward `monthly_burn_cents`. Yearly ÷ 12. Usage treated like monthly for planning.
3. **Runway** — `remaining raise targets (active/planned) ÷ monthly burn`. Optimistic if raises do not close.
4. **Two burn numbers** — Live ledger burn vs static `seed_prep.current_monthly_burn_cents` (planning default). Prefer live after seed/refresh.
5. **Receipts** — Private `admin-finance` bucket; paste Venmo/invoice URL or upload image (≤ 2 MB).
6. **Idempotency** — Stripe revenue keyed by `stripe_invoice_id`. Monthly refresh skips vendors that already have a row this calendar month.

### Access & security

7. **Capability** — `company_finance` required for all `/api/finance/*` and the OS strip. OG + team defaults include it; revoke via Team access overrides.
8. **RLS** — Tables have RLS on with **no client policies**. Only service-role server code reads/writes.
9. **Session** — Cookie session (`credentials: "include"`). No CSRF tokens; rely on SameSite lax + admin gate.
10. **Hosts** — Localhost vs 127.0.0.1 cookies differ. Admin preview `p4x2q8.tryesi.com` is OG-only. Production `tryesi.com`.
11. **Secrets** — `SUPABASE_SERVICE_ROLE_KEY` must be on the deployment or finance reads empty / writes fail.

### Ops hygiene

12. **New SaaS bill** — Update `SEED_PREP_EXPENSES` → Apply seed-prep / Refresh this month → mark `due`/`paid` + receipt.
13. **Canceling subscription** — Keep row through final charge; then `canceled` (do not delete history).
14. **Payroll** — Never hand-enter Head Lead pay as a random expense; use Lead pay → Mark paid (auto OPEX).
15. **Migrations** — Finance SQL is **manual** on both Supabase projects before promote. Vercel does not run migrations.
16. **Promote train** — `staging` → m7k9n2 · `main` → p4x2q8 · workflow → **tryesi.com**.

### Separation of concerns

17. **Email cost (Resend)** vs **email delivery** (`lib/email/resend.ts`) — billing row ≠ API key health.
18. **Analytics MRR** vs **ledger `revenue_mrr_cents`** — different sources; reconcile when fundraising.
19. **Ambition raise** — Deck-only scenarios in ledger; do not treat as committed targets.

---

## 3. Data model

| Table / bucket | Migration | Purpose |
|----------------|-----------|---------|
| `esi_company_expenses` | `20260709160000_company_finance.sql` | OPEX |
| `esi_fundraising_milestones` | same (+ SAFE cols in `20260710180000`) | Raise ladder |
| `esi_company_revenue` | `20260710180000_ledger_safe_revenue.sql` | Stripe + manual inflows |
| Storage `admin-finance` | `20260710190000_admin_finance_receipts.sql` | Private receipts |

**Expense categories:** `domain` · `hosting` · `database` · `ai` · `payments` · `email` · `tools` · `marketing` · `legal` · `payroll` · `other`  
**Billing cycles:** `one_time` · `monthly` · `yearly` · `usage`  
**Expense statuses:** `planned` · `paid` · `due` · `canceled`

Canonical types: `lib/db/company-finance.ts`. Planning defaults: `lib/finance/seed-prep.ts`.

---

## 4. Network & APIs

All routes: **admin session + `company_finance`**. Base: same origin as the app (tryesi.com / preview hosts).

| Method | Path | Body / query | Returns |
|--------|------|--------------|---------|
| `GET` | `/api/finance` | optional `?view=summary` | Full `FinanceDashboard` **or** `{ summary, due_vendors }` |
| `POST` | `/api/finance` | `kind`: `expense` \| `milestone` \| `revenue` \| `seed` \| `refresh_month` | Created entity or seed/refresh counts + dashboard |
| `PATCH` | `/api/finance/expenses/:id` | `ExpenseInput` | `{ item }` |
| `DELETE` | `/api/finance/expenses/:id` | — | `{ ok: true }` |
| `PATCH` | `/api/finance/milestones/:id` | `FundraisingMilestoneInput` | `{ item }` |
| `DELETE` | `/api/finance/milestones/:id` | — | `{ ok: true }` |
| `POST` | `/api/finance/receipts/upload` | `multipart`: `file`, optional `expense_id` | path + view URL |
| `GET` | `/api/finance/receipts/view?path=` | — | 302 to signed URL (~15 min) |

### POST `kind` contracts

```ts
{ kind: "seed", refreshDefaults?: boolean }
{ kind: "refresh_month" }
{ kind: "expense", expense: ExpenseInput }
{ kind: "milestone", milestone: FundraisingMilestoneInput }
{ kind: "revenue", revenue: CompanyRevenueInput }
```

### Auth errors

| Code | When |
|------|------|
| `403 forbidden` | Not signed-in admin |
| `403 capability_forbidden` | Admin missing `company_finance` |

### Auto-posters (not under `/api/finance`)

| Source | Writes | Trigger |
|--------|--------|---------|
| Stripe webhook | `esi_company_revenue` | `invoice.paid` (idempotent on `stripe_invoice_id`) |
| Head Lead Mark paid | `esi_company_expenses` (`payroll`) | Admin Lead pay UI |

---

## 5. UI components

| Component | Path | Role |
|-----------|------|------|
| `AdminFinanceSummary` | `components/admin/AdminFinanceSummary.tsx` | OS strip: burn, runway, dues, due vendors |
| `AdminHub` | `components/admin/AdminHub.tsx` | Renders strip when capability present |
| `OpsLedgerClient` | `components/finance/OpsLedgerClient.tsx` | Full ledger |
| `OpsLedgerShell` | `components/finance/OpsLedgerShell.tsx` | Nav shell |

Styles: strip uses `esi-admin__stats` / `esi-admin-stat` in `admin-analytics.css`. Ledger uses `ops-ledger.css`.

---

## 6. Use cases (detailed)

### UC-1 — Report a new SaaS bill (e.g. Resend Transactional Pro)

1. Confirm plan + amount + cancel date in vendor billing UI.
2. Update or add `SEED_PREP_EXPENSES` row (`status: due` if confirmed, notes with cancel date).
3. Deploy code (or edit live row on ledger if one-off).
4. On `/q8n4x2`: **Apply seed-prep defaults** (refresh) or **Refresh this month**.
5. When card/Venmo charges: set `paid`, paste receipt URL or upload.
6. OS strip shows vendor under **Due vendors** until paid.

### UC-2 — Glance burn on dashboard / Admin OS without opening ledger

1. Sign in as admin with `company_finance`.
2. Open `/dashboard` or `/admin` (any tab).
3. Strip loads `GET /api/finance?view=summary` (403 if capability missing — UI never mounts for non-admins).
4. Click **Open ledger →** for CRUD (dashboard also links **Admin OS →**).

### UC-3 — Monthly OPEX rollover

1. Ledger → **Refresh this month**.
2. Creates monthly/usage template rows for vendors missing this `YYYY-MM`.
3. Prior `paid` templates become `due` for the new month (receipts not overwritten).

### UC-4 — Seed / SAFE planning

1. Apply seed-prep defaults (milestones + expenses).
2. Edit seed milestone: valuation, equity %, instrument, `safe_status`, doc URL.
3. Track gap via summary `gap_to_seed_cents`.

### UC-5 — Beta revenue lands

1. Customer pays via Stripe.
2. Webhook inserts revenue row.
3. Ledger Revenue tab + `revenue_mrr_cents` update; OS strip does not replace Analytics beta charts.

### UC-6 — Head Lead payout → payroll OPEX

1. Beta program → Lead pay → Mark paid (+ optional receipt).
2. Server creates expense `category: payroll`, `status: paid`.
3. Burn increases; do not duplicate manually.

### UC-7 — Cancel a subscription (Resend cancels Aug 12)

1. Keep `due`/`paid` through final invoice month.
2. After last charge: status `canceled`, note “canceled YYYY-MM-DD”.
3. Refresh month will still try template vendors — update seed-prep status to `canceled` or remove from monthly templates when permanently gone.

### UC-8 — Restrict who sees money

1. Team access → override capabilities without `company_finance`.
2. Strip hidden; `/api/finance` returns `capability_forbidden`; send them to other OS tabs only.

### UC-9 — Promote to tryesi.com

1. Push/merge to `main` (admin preview `p4x2q8.tryesi.com`).
2. Confirm finance migrations applied on **prod** Supabase.
3. `npm run promote:check` (parity).
4. GitHub Action **Promote to tryesi.com (production)**.
5. Smoke: `/admin` strip + `/q8n4x2` load + one expense PATCH.

### UC-10 — Receipt dispute / audit

1. Open expense → view signed receipt URL.
2. Filter ledger by vendor/category; export mentally via notes + invoice URLs.
3. Do not download via public storage URLs (bucket is private).

---

## 7. Current known stack lines (Jul 2026)

See `docs/SEED_PREP_FUNDRAISING.md` and `SEED_PREP_EXPENSES`. Highlight:

| Vendor | Cadence | Amount | Status note |
|--------|---------|--------|-------------|
| Resend | monthly | **$20.00** Transactional Pro · 50k | **due** · cancels **Aug 12, 2026** |
| Supabase / Vercel / Cursor / Adobe / Higgsfield | monthly | Venmo-confirmed | paid |
| GitHub Actions / Cloud auth | monthly | budgets | due |

---

## 8. Deploy & env matrix

| Stage | Host | Branch | Finance DB |
|-------|------|--------|------------|
| Dev | m7k9n2.tryesi.com | `staging` | Test Supabase |
| Admin preview | p4x2q8.tryesi.com | `main` | Prod Supabase |
| Production | tryesi.com | promote workflow | Prod Supabase |

Required env: `SUPABASE_SERVICE_ROLE_KEY`, admin emails / team admins, Stripe webhook secret (for revenue auto-post), Resend API key (delivery only).

---

## 9. Related docs

- [`SEED_PREP_FUNDRAISING.md`](SEED_PREP_FUNDRAISING.md) — raise model + burn table  
- [`HEAD_LEAD_PAYOUTS.md`](HEAD_LEAD_PAYOUTS.md) — payroll bridge  
- [`RELEASE_STAGES.md`](RELEASE_STAGES.md) · [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md)  
- Capability copy: `lib/admin/team-access.ts` → `company_finance`
