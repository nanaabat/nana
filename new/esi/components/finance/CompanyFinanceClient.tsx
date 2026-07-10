"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  EXPENSE_BILLING_CYCLES,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUSES,
  FUNDRAISING_ROUND_TYPES,
  FUNDRAISING_STATUSES,
  type CompanyExpense,
  type ExpenseBillingCycle,
  type ExpenseCategory,
  type ExpenseStatus,
  type FinanceSummary,
  type FundraisingMilestone,
  type FundraisingRoundType,
  type FundraisingStatus,
} from "@/lib/db/company-finance";
import { formatUsdFromCents, type SeedPrepPlan } from "@/lib/finance/seed-prep";

type Props = {
  adminEmail: string;
};

type ExpenseForm = {
  vendor: string;
  category: ExpenseCategory;
  description: string;
  amount_usd: string;
  incurred_on: string;
  billing_cycle: ExpenseBillingCycle;
  status: ExpenseStatus;
  payment_method: string;
  invoice_url: string;
  notes: string;
};

type MilestoneForm = {
  title: string;
  round_type: FundraisingRoundType;
  target_usd: string;
  raised_usd: string;
  status: FundraisingStatus;
  target_date: string;
  closed_date: string;
  sort_order: string;
  criteria: string;
  notes: string;
};

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  domain: "Domain",
  hosting: "Hosting",
  database: "Database",
  ai: "AI",
  payments: "Payments",
  email: "Email",
  tools: "Tools",
  marketing: "Marketing",
  legal: "Legal",
  payroll: "Payroll",
  other: "Other",
};

const CYCLE_LABELS: Record<ExpenseBillingCycle, string> = {
  one_time: "One-time",
  monthly: "Monthly",
  yearly: "Yearly",
  usage: "Usage",
};

const ROUND_LABELS: Record<FundraisingRoundType, string> = {
  bootstrap: "Bootstrap",
  friends_family: "Friends & family",
  pre_seed: "Pre-seed",
  seed: "Seed",
  series_a: "Series A",
  grant: "Grant",
  revenue: "Revenue",
  other: "Other",
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyExpense(): ExpenseForm {
  return {
    vendor: "",
    category: "other",
    description: "",
    amount_usd: "",
    incurred_on: todayIso(),
    billing_cycle: "monthly",
    status: "paid",
    payment_method: "",
    invoice_url: "",
    notes: "",
  };
}

function emptyMilestone(): MilestoneForm {
  return {
    title: "",
    round_type: "pre_seed",
    target_usd: "",
    raised_usd: "0",
    status: "planned",
    target_date: "",
    closed_date: "",
    sort_order: "0",
    criteria: "",
    notes: "",
  };
}

function centsToUsd(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
}

function parseUsdToCents(value: string): number {
  const n = Number(String(value).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) throw new Error("Enter a valid dollar amount");
  return Math.round(n * 100);
}

function expenseToForm(row: CompanyExpense): ExpenseForm {
  return {
    vendor: row.vendor,
    category: row.category,
    description: row.description,
    amount_usd: (row.amount_cents / 100).toFixed(2),
    incurred_on: row.incurred_on,
    billing_cycle: row.billing_cycle,
    status: row.status,
    payment_method: row.payment_method ?? "",
    invoice_url: row.invoice_url ?? "",
    notes: row.notes ?? "",
  };
}

function milestoneToForm(row: FundraisingMilestone): MilestoneForm {
  return {
    title: row.title,
    round_type: row.round_type,
    target_usd: (row.target_amount_cents / 100).toFixed(2),
    raised_usd: (row.raised_amount_cents / 100).toFixed(2),
    status: row.status,
    target_date: row.target_date ?? "",
    closed_date: row.closed_date ?? "",
    sort_order: String(row.sort_order),
    criteria: row.criteria ?? "",
    notes: row.notes ?? "",
  };
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="esi-admin-stat">
      <p className="esi-admin-stat__label">{label}</p>
      <p className="esi-admin-stat__value">{value}</p>
      {hint ? <p className="esi-admin-stat__hint">{hint}</p> : null}
    </div>
  );
}

export function CompanyFinanceClient({ adminEmail }: Props) {
  const [expenses, setExpenses] = useState<CompanyExpense[]>([]);
  const [milestones, setMilestones] = useState<FundraisingMilestone[]>([]);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [seedPrep, setSeedPrep] = useState<SeedPrepPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [panel, setPanel] = useState<"expenses" | "milestones">("expenses");
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(emptyExpense);
  const [milestoneForm, setMilestoneForm] = useState<MilestoneForm>(emptyMilestone);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);

  const applyDashboard = useCallback((data: {
    expenses?: CompanyExpense[];
    milestones?: FundraisingMilestone[];
    summary?: FinanceSummary | null;
    seed_prep?: SeedPrepPlan | null;
  }) => {
    setExpenses(data.expenses ?? []);
    setMilestones(data.milestones ?? []);
    setSummary(data.summary ?? null);
    setSeedPrep(data.seed_prep ?? null);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/finance", { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Could not load finance");
      applyDashboard(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load finance");
      applyDashboard({});
    } finally {
      setLoading(false);
    }
  }, [applyDashboard]);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryMax = useMemo(
    () => Math.max(1, ...(summary?.by_category.map((c) => c.amount_cents) ?? [1])),
    [summary]
  );

  async function seedStarters() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const hasData = expenses.length > 0 || milestones.length > 0;
      const refreshDefaults =
        hasData &&
        window.confirm(
          "Update existing rows to the latest seed-prep planning defaults?\n\nOK = refresh planning amounts (keeps Raised on milestones).\nCancel = only add missing vendors / fill $0 expense rows."
        );
      const res = await fetch("/api/finance", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "seed", refreshDefaults }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Seed failed");
      applyDashboard(data);
      const seeded = data.seed as {
        expenses_created?: number;
        milestones_created?: number;
        expenses_updated?: number;
        milestones_updated?: number;
      } | undefined;
      const total =
        (seeded?.expenses_created ?? 0) +
        (seeded?.milestones_created ?? 0) +
        (seeded?.expenses_updated ?? 0) +
        (seeded?.milestones_updated ?? 0);
      if (total === 0) {
        setNotice("Seed-prep defaults already applied. Edit rows to match real invoices.");
      } else {
        setNotice(
          `Applied seed-prep plan: +${seeded?.expenses_created ?? 0}/~${seeded?.expenses_updated ?? 0} expenses, +${seeded?.milestones_created ?? 0}/~${seeded?.milestones_updated ?? 0} milestones. Replace estimates with invoices.`
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Seed failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveExpense() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        vendor: expenseForm.vendor,
        category: expenseForm.category,
        description: expenseForm.description,
        amount_cents: parseUsdToCents(expenseForm.amount_usd),
        incurred_on: expenseForm.incurred_on,
        billing_cycle: expenseForm.billing_cycle,
        status: expenseForm.status,
        payment_method: expenseForm.payment_method || null,
        invoice_url: expenseForm.invoice_url || null,
        notes: expenseForm.notes || null,
      };

      const res = await fetch(
        editingExpenseId
          ? `/api/finance/expenses/${editingExpenseId}`
          : "/api/finance",
        {
          method: editingExpenseId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editingExpenseId ? payload : { kind: "expense", expense: payload }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Save failed");
      setNotice(editingExpenseId ? "Expense updated." : "Expense added.");
      setEditingExpenseId(null);
      setExpenseForm(emptyExpense());
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveMilestone() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        title: milestoneForm.title,
        round_type: milestoneForm.round_type,
        target_amount_cents: parseUsdToCents(milestoneForm.target_usd),
        raised_amount_cents: parseUsdToCents(milestoneForm.raised_usd || "0"),
        status: milestoneForm.status,
        target_date: milestoneForm.target_date || null,
        closed_date: milestoneForm.closed_date || null,
        sort_order: Number(milestoneForm.sort_order) || 0,
        criteria: milestoneForm.criteria || null,
        notes: milestoneForm.notes || null,
      };

      const res = await fetch(
        editingMilestoneId
          ? `/api/finance/milestones/${editingMilestoneId}`
          : "/api/finance",
        {
          method: editingMilestoneId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingMilestoneId ? payload : { kind: "milestone", milestone: payload }
          ),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Save failed");
      setNotice(editingMilestoneId ? "Milestone updated." : "Milestone added.");
      setEditingMilestoneId(null);
      setMilestoneForm(emptyMilestone());
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeExpense(id: string) {
    if (!window.confirm("Delete this expense?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/expenses/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Delete failed");
      if (editingExpenseId === id) {
        setEditingExpenseId(null);
        setExpenseForm(emptyExpense());
      }
      setNotice("Expense deleted.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeMilestone(id: string) {
    if (!window.confirm("Delete this fundraising milestone?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/milestones/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Delete failed");
      if (editingMilestoneId === id) {
        setEditingMilestoneId(null);
        setMilestoneForm(emptyMilestone());
      }
      setNotice("Milestone deleted.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  const empty = !loading && expenses.length === 0 && milestones.length === 0;

  return (
    <div className="esi-admin-finance">
      <header className="esi-finance-ledger__head">
        <div className="esi-finance-ledger__intro">
          <p className="esi-admin__eyebrow">Burn · runway · raise</p>
          <p className="esi-finance-ledger__lede">
            Source of truth for deck numbers. Signed in as {adminEmail}.
          </p>
        </div>
        <div className="esi-finance-ledger__actions">
          <Link
            className="esi-admin__refresh"
            href="/admin?tab=beta_program&panel=payouts"
          >
            Lead payouts →
          </Link>
          <button
            type="button"
            className="esi-admin__refresh"
            onClick={() => void load()}
            disabled={loading || busy}
          >
            Refresh
          </button>
          <button
            type="button"
            className="esi-admin-beta-btn is-accept"
            onClick={() => void seedStarters()}
            disabled={busy}
          >
            Apply seed-prep defaults
          </button>
        </div>
      </header>

      {error ? <p className="esi-admin__error">{error}</p> : null}
      {notice ? <p className="esi-admin__notice">{notice}</p> : null}


      {loading ? (
        <p className="esi-admin__panel-note">Loading company finance…</p>
      ) : (
        <>
          <div className="esi-admin__stats">
            <StatCard
              label="Seed ask"
              value={formatUsdFromCents(summary?.seed_ask_cents ?? seedPrep?.seed_ask_cents ?? 0)}
              hint={
                summary?.gap_to_seed_cents
                  ? `${formatUsdFromCents(summary.gap_to_seed_cents)} still to raise`
                  : seedPrep?.seed_ask_label
              }
            />
            <StatCard
              label="Est. monthly burn"
              value={centsToUsd(summary?.monthly_burn_cents ?? 0)}
              hint={
                summary?.runway_months_estimate != null
                  ? `~${summary.runway_months_estimate} mo if open raises close`
                  : "From monthly / yearly / usage rows"
              }
            />
            <StatCard
              label="Paid + due"
              value={centsToUsd(summary?.total_spent_cents ?? 0)}
              hint={`${summary?.expense_count ?? 0} active line items`}
            />
            <StatCard
              label="Beta goal MRR"
              value={formatUsdFromCents(seedPrep?.beta_goal_mrr_cents ?? 2_000_000)}
              hint={`Keep ~${formatUsdFromCents(seedPrep?.beta_goal_net_cents ?? 1_700_000)} after lead share`}
            />
          </div>

          {seedPrep ? (
            <section className="esi-admin__panel esi-admin-finance__seed" aria-labelledby="seed-prep">
              <h2 id="seed-prep" className="esi-admin__panel-title">
                Seed prep · how much &amp; why
              </h2>
              <p className="esi-admin-finance__thesis">{seedPrep.thesis}</p>

              <div className="esi-admin-finance__seed-grid">
                <div>
                  <p className="esi-admin__subhead">Raise ladder</p>
                  <ul className="esi-admin-finance__ladder">
                    <li>
                      <strong>Bootstrap</strong> {formatUsdFromCents(1_500_000)} · cover infra now
                    </li>
                    <li>
                      <strong>Friends &amp; family</strong>{" "}
                      {formatUsdFromCents(seedPrep.bridge_ask_cents)} · optional bridge
                    </li>
                    <li>
                      <strong>Seed</strong> {formatUsdFromCents(seedPrep.seed_ask_cents)} ·{" "}
                      {seedPrep.runway_months} months @ ~
                      {formatUsdFromCents(seedPrep.target_monthly_burn_cents)}/mo
                    </li>
                  </ul>
                  <p className="esi-admin__meta-line">
                    Planning burn today ≈ {formatUsdFromCents(seedPrep.current_monthly_burn_cents)}
                    /mo (infra + AI + mid-ramp lead share). At 1,000 paid: lead share{" "}
                    {formatUsdFromCents(seedPrep.lead_share_at_goal_cents)}/mo funded from MRR.
                  </p>
                </div>

                <div>
                  <p className="esi-admin__subhead">Use of funds ({seedPrep.seed_ask_label})</p>
                  <div className="esi-admin-finance__bars">
                    {seedPrep.use_of_funds.map((line) => (
                      <div key={line.id} className="esi-admin-bar">
                        <div className="esi-admin-bar__meta">
                          <span className="esi-admin-bar__label">
                            {line.label} · {line.pct}%
                          </span>
                          <span className="esi-admin-bar__value">
                            {formatUsdFromCents(line.amount_cents)}
                          </span>
                        </div>
                        <div className="esi-admin-bar__track" aria-hidden>
                          <div className="esi-admin-bar__fill" style={{ width: `${line.pct}%` }} />
                        </div>
                        <p className="esi-admin-finance__fund-detail">{line.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <p className="esi-admin__subhead">Proof points before opening seed</p>
              <ul className="esi-admin-finance__proof">
                {seedPrep.proof_points.map((p) => (
                  <li key={p.id}>
                    <strong>{p.label}</strong>
                    <span>{p.target}</span>
                    <em>{p.why}</em>
                  </li>
                ))}
              </ul>

              <ol className="esi-admin-finance__narrative">
                {seedPrep.narrative.map((line) => (
                  <li key={line.slice(0, 48)}>{line}</li>
                ))}
              </ol>
            </section>
          ) : null}

          {summary && summary.by_category.length > 0 ? (
            <section className="esi-admin__panel" aria-labelledby="finance-by-cat">
              <h2 id="finance-by-cat" className="esi-admin__panel-title">
                Spend by category
              </h2>
              <div className="esi-admin-finance__bars">
                {summary.by_category.map((row) => {
                  const pct = Math.round((row.amount_cents / categoryMax) * 100);
                  return (
                    <div key={row.category} className="esi-admin-bar">
                      <div className="esi-admin-bar__meta">
                        <span className="esi-admin-bar__label">
                          {CATEGORY_LABELS[row.category]} · {row.count}
                        </span>
                        <span className="esi-admin-bar__value">{centsToUsd(row.amount_cents)}</span>
                      </div>
                      <div className="esi-admin-bar__track" aria-hidden>
                        <div className="esi-admin-bar__fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {empty ? (
            <section className="esi-admin__panel">
              <h2 className="esi-admin__panel-title">Load seed-prep defaults</h2>
              <p className="esi-admin__panel-note">
                Applies realistic burn for domain, Supabase, Vercel, AI, Stripe, Resend, Workspace,
                legal, and Head Lead share — plus bootstrap / F&amp;F / <strong>$2.0M seed</strong>{" "}
                milestones with use-of-funds. Then replace estimates with your real invoices.
              </p>
              <button
                type="button"
                className="esi-admin-beta-btn is-accept"
                onClick={() => void seedStarters()}
                disabled={busy}
              >
                Apply seed-prep defaults
              </button>
            </section>
          ) : null}

          <div className="esi-admin-finance__switch" role="tablist" aria-label="Finance panels">
            <button
              type="button"
              role="tab"
              aria-selected={panel === "expenses"}
              className={`esi-admin__tab${panel === "expenses" ? " is-active" : ""}`}
              onClick={() => setPanel("expenses")}
            >
              Expenses
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "milestones"}
              className={`esi-admin__tab${panel === "milestones" ? " is-active" : ""}`}
              onClick={() => setPanel("milestones")}
            >
              Fundraising
            </button>
          </div>

          {panel === "expenses" ? (
            <div className="esi-admin-publish__layout">
              <section className="esi-admin__panel esi-admin-publish__list-panel">
                <h2 className="esi-admin__panel-title">Ledger</h2>
                {expenses.length === 0 ? (
                  <p className="esi-admin__empty">No expenses yet.</p>
                ) : (
                  <ul className="esi-admin-publish__list">
                    {expenses.map((row) => (
                      <li key={row.id} className="esi-admin-publish__item">
                        <button
                          type="button"
                          className="esi-admin-publish__item-main"
                          onClick={() => {
                            setEditingExpenseId(row.id);
                            setExpenseForm(expenseToForm(row));
                          }}
                        >
                          <span className="esi-admin-publish__item-title">{row.vendor}</span>
                          <span className="esi-admin-publish__item-meta">
                            {CATEGORY_LABELS[row.category]} · {CYCLE_LABELS[row.billing_cycle]} ·{" "}
                            {row.incurred_on}
                          </span>
                        </button>
                        <div className="esi-admin-finance__row-side">
                          <span className={`esi-admin-beta-status is-${row.status}`}>{row.status}</span>
                          <strong>{centsToUsd(row.amount_cents)}</strong>
                          <button
                            type="button"
                            className="esi-admin-beta-btn"
                            onClick={() => void removeExpense(row.id)}
                            disabled={busy}
                          >
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="esi-admin__panel">
                <h2 className="esi-admin__panel-title">
                  {editingExpenseId ? "Edit expense" : "Add expense"}
                </h2>
                <form
                  className="esi-admin-publish__form esi-admin-finance__form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveExpense();
                  }}
                >
                  <label>
                    Vendor
                    <input
                      value={expenseForm.vendor}
                      onChange={(e) => setExpenseForm((f) => ({ ...f, vendor: e.target.value }))}
                      required
                      placeholder="Supabase"
                    />
                  </label>
                  <div className="esi-admin-finance__row2">
                    <label>
                      Category
                      <select
                        value={expenseForm.category}
                        onChange={(e) =>
                          setExpenseForm((f) => ({
                            ...f,
                            category: e.target.value as ExpenseCategory,
                          }))
                        }
                      >
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Amount (USD)
                      <input
                        value={expenseForm.amount_usd}
                        onChange={(e) =>
                          setExpenseForm((f) => ({ ...f, amount_usd: e.target.value }))
                        }
                        required
                        inputMode="decimal"
                        placeholder="25.00"
                      />
                    </label>
                  </div>
                  <label>
                    Description
                    <input
                      value={expenseForm.description}
                      onChange={(e) =>
                        setExpenseForm((f) => ({ ...f, description: e.target.value }))
                      }
                      placeholder="Pro plan — production project"
                    />
                  </label>
                  <div className="esi-admin-finance__row2">
                    <label>
                      Incurred on
                      <input
                        type="date"
                        value={expenseForm.incurred_on}
                        onChange={(e) =>
                          setExpenseForm((f) => ({ ...f, incurred_on: e.target.value }))
                        }
                        required
                      />
                    </label>
                    <label>
                      Billing cycle
                      <select
                        value={expenseForm.billing_cycle}
                        onChange={(e) =>
                          setExpenseForm((f) => ({
                            ...f,
                            billing_cycle: e.target.value as ExpenseBillingCycle,
                          }))
                        }
                      >
                        {EXPENSE_BILLING_CYCLES.map((c) => (
                          <option key={c} value={c}>
                            {CYCLE_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="esi-admin-finance__row2">
                    <label>
                      Status
                      <select
                        value={expenseForm.status}
                        onChange={(e) =>
                          setExpenseForm((f) => ({
                            ...f,
                            status: e.target.value as ExpenseStatus,
                          }))
                        }
                      >
                        {EXPENSE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Payment method
                      <input
                        value={expenseForm.payment_method}
                        onChange={(e) =>
                          setExpenseForm((f) => ({ ...f, payment_method: e.target.value }))
                        }
                        placeholder="Company card"
                      />
                    </label>
                  </div>
                  <label>
                    Invoice URL
                    <input
                      value={expenseForm.invoice_url}
                      onChange={(e) =>
                        setExpenseForm((f) => ({ ...f, invoice_url: e.target.value }))
                      }
                      placeholder="https://…"
                    />
                  </label>
                  <label>
                    Notes
                    <textarea
                      value={expenseForm.notes}
                      onChange={(e) => setExpenseForm((f) => ({ ...f, notes: e.target.value }))}
                      rows={3}
                    />
                  </label>
                  <div className="esi-admin-publish__toolbar">
                    <button type="submit" className="esi-admin-beta-btn is-accept" disabled={busy}>
                      {editingExpenseId ? "Save expense" : "Add expense"}
                    </button>
                    {editingExpenseId ? (
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        onClick={() => {
                          setEditingExpenseId(null);
                          setExpenseForm(emptyExpense());
                        }}
                      >
                        Cancel edit
                      </button>
                    ) : null}
                  </div>
                </form>
              </section>
            </div>
          ) : (
            <div className="esi-admin-publish__layout">
              <section className="esi-admin__panel esi-admin-publish__list-panel">
                <h2 className="esi-admin__panel-title">Milestones</h2>
                {milestones.length === 0 ? (
                  <p className="esi-admin__empty">No fundraising milestones yet.</p>
                ) : (
                  <ul className="esi-admin-publish__list">
                    {milestones.map((row) => {
                      const pct =
                        row.target_amount_cents > 0
                          ? Math.min(
                              100,
                              Math.round((row.raised_amount_cents / row.target_amount_cents) * 100)
                            )
                          : 0;
                      return (
                        <li key={row.id} className="esi-admin-publish__item esi-admin-finance__milestone">
                          <button
                            type="button"
                            className="esi-admin-publish__item-main"
                            onClick={() => {
                              setEditingMilestoneId(row.id);
                              setMilestoneForm(milestoneToForm(row));
                            }}
                          >
                            <span className="esi-admin-publish__item-title">{row.title}</span>
                            <span className="esi-admin-publish__item-meta">
                              {ROUND_LABELS[row.round_type]} · {centsToUsd(row.raised_amount_cents)} /{" "}
                              {centsToUsd(row.target_amount_cents)}
                            </span>
                            <div className="esi-admin-bar__track" aria-hidden>
                              <div className="esi-admin-bar__fill" style={{ width: `${pct}%` }} />
                            </div>
                          </button>
                          <div className="esi-admin-finance__row-side">
                            <span className={`esi-admin-beta-status is-${row.status}`}>{row.status}</span>
                            <button
                              type="button"
                              className="esi-admin-beta-btn"
                              onClick={() => void removeMilestone(row.id)}
                              disabled={busy}
                            >
                              Delete
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="esi-admin__panel">
                <h2 className="esi-admin__panel-title">
                  {editingMilestoneId ? "Edit milestone" : "Add milestone"}
                </h2>
                <form
                  className="esi-admin-publish__form esi-admin-finance__form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveMilestone();
                  }}
                >
                  <label>
                    Title
                    <input
                      value={milestoneForm.title}
                      onChange={(e) => setMilestoneForm((f) => ({ ...f, title: e.target.value }))}
                      required
                      placeholder="Pre-seed"
                    />
                  </label>
                  <div className="esi-admin-finance__row2">
                    <label>
                      Round
                      <select
                        value={milestoneForm.round_type}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({
                            ...f,
                            round_type: e.target.value as FundraisingRoundType,
                          }))
                        }
                      >
                        {FUNDRAISING_ROUND_TYPES.map((r) => (
                          <option key={r} value={r}>
                            {ROUND_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status
                      <select
                        value={milestoneForm.status}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({
                            ...f,
                            status: e.target.value as FundraisingStatus,
                          }))
                        }
                      >
                        {FUNDRAISING_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="esi-admin-finance__row2">
                    <label>
                      Target (USD)
                      <input
                        value={milestoneForm.target_usd}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({ ...f, target_usd: e.target.value }))
                        }
                        required
                        inputMode="decimal"
                      />
                    </label>
                    <label>
                      Raised (USD)
                      <input
                        value={milestoneForm.raised_usd}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({ ...f, raised_usd: e.target.value }))
                        }
                        inputMode="decimal"
                      />
                    </label>
                  </div>
                  <div className="esi-admin-finance__row2">
                    <label>
                      Target date
                      <input
                        type="date"
                        value={milestoneForm.target_date}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({ ...f, target_date: e.target.value }))
                        }
                      />
                    </label>
                    <label>
                      Closed date
                      <input
                        type="date"
                        value={milestoneForm.closed_date}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({ ...f, closed_date: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Sort order
                    <input
                      value={milestoneForm.sort_order}
                      onChange={(e) =>
                        setMilestoneForm((f) => ({ ...f, sort_order: e.target.value }))
                      }
                      inputMode="numeric"
                    />
                  </label>
                  <label>
                    Criteria / proof points
                    <textarea
                      value={milestoneForm.criteria}
                      onChange={(e) =>
                        setMilestoneForm((f) => ({ ...f, criteria: e.target.value }))
                      }
                      rows={4}
                      placeholder="What must be true before this round opens or closes"
                    />
                  </label>
                  <label>
                    Notes
                    <textarea
                      value={milestoneForm.notes}
                      onChange={(e) => setMilestoneForm((f) => ({ ...f, notes: e.target.value }))}
                      rows={2}
                    />
                  </label>
                  <div className="esi-admin-publish__toolbar">
                    <button type="submit" className="esi-admin-beta-btn is-accept" disabled={busy}>
                      {editingMilestoneId ? "Save milestone" : "Add milestone"}
                    </button>
                    {editingMilestoneId ? (
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        onClick={() => {
                          setEditingMilestoneId(null);
                          setMilestoneForm(emptyMilestone());
                        }}
                      >
                        Cancel edit
                      </button>
                    ) : null}
                  </div>
                </form>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
