"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  EXPENSE_BILLING_CYCLES,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUSES,
  FUNDRAISING_ROUND_TYPES,
  FUNDRAISING_STATUSES,
  type CompanyExpense,
  type CompanyRevenue,
  type ExpenseBillingCycle,
  type ExpenseCategory,
  type ExpenseStatus,
  type FinanceSummary,
  type FundraisingMilestone,
  type FundraisingRoundType,
  type FundraisingStatus,
} from "@/lib/db/company-finance";
import {
  equityPctFromAskAndValuation,
  formatUsdFromCents,
  SAFE_INSTRUMENTS,
  SAFE_STATUSES,
  type SafeInstrument,
  type SafeStatus,
  type SeedPrepPlan,
} from "@/lib/finance/seed-prep";
import {
  getAmbitionRaisePlan,
  type AmbitionRaisePlan,
  type AmbitionScenario,
} from "@/lib/finance/ambition-raise";
import { isReceiptImageUrl } from "@/lib/finance/receipt-url";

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
  valuation_usd: string;
  equity_pct: string;
  instrument: SafeInstrument | "";
  safe_status: SafeStatus | "";
  safe_doc_url: string;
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

const AMBITION_ROUND_LABELS: Record<"pre_seed" | "seed", string> = {
  pre_seed: "Pre-seed",
  seed: "Seed",
};

const INSTRUMENT_LABELS: Record<SafeInstrument, string> = {
  yc_post_money_safe: "YC post-money SAFE",
  yc_pre_money_safe: "YC pre-money SAFE",
  priced_equity: "Priced equity",
  convertible_note: "Convertible note",
  grant: "Grant",
  other: "Other",
};

const SAFE_STATUS_LABELS: Record<SafeStatus, string> = {
  not_started: "Not started",
  drafting: "Drafting application",
  applied: "Applied",
  interview: "Interview",
  offered: "Offered",
  signed: "Signed",
  funded: "Funded",
  passed: "Passed",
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
    valuation_usd: "",
    equity_pct: "",
    instrument: "",
    safe_status: "",
    safe_doc_url: "",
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
    valuation_usd:
      row.valuation_cents != null ? (row.valuation_cents / 100).toFixed(2) : "",
    equity_pct: row.equity_pct != null ? String(row.equity_pct) : "",
    instrument: row.instrument ?? "",
    safe_status: row.safe_status ?? "",
    safe_doc_url: row.safe_doc_url ?? "",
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
    <div className="esi-ops-ledger__stat">
      <p className="esi-ops-ledger__stat-label">{label}</p>
      <p className="esi-ops-ledger__stat-value">{value}</p>
      {hint ? <p className="esi-ops-ledger__stat-hint">{hint}</p> : null}
    </div>
  );
}

export function OpsLedgerClient({ adminEmail }: Props) {
  const [expenses, setExpenses] = useState<CompanyExpense[]>([]);
  const [milestones, setMilestones] = useState<FundraisingMilestone[]>([]);
  const [revenue, setRevenue] = useState<CompanyRevenue[]>([]);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [seedPrep, setSeedPrep] = useState<SeedPrepPlan | null>(null);
  const [ambitionRaise, setAmbitionRaise] = useState<AmbitionRaisePlan>(() =>
    getAmbitionRaisePlan()
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [panel, setPanel] = useState<"expenses" | "milestones" | "revenue">("expenses");
  const [raiseTab, setRaiseTab] = useState<"working" | "ambition">("working");
  const [ambitionScenarioId, setAmbitionScenarioId] = useState<string>("seed-20m-200m");
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(emptyExpense);
  const [milestoneForm, setMilestoneForm] = useState<MilestoneForm>(emptyMilestone);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);

  const applyDashboard = useCallback((data: {
    expenses?: CompanyExpense[];
    milestones?: FundraisingMilestone[];
    revenue?: CompanyRevenue[];
    summary?: FinanceSummary | null;
    seed_prep?: SeedPrepPlan | null;
    ambition_raise?: AmbitionRaisePlan | null;
  }) => {
    setExpenses(data.expenses ?? []);
    setMilestones(data.milestones ?? []);
    setRevenue(data.revenue ?? []);
    setSummary(data.summary ?? null);
    setSeedPrep(data.seed_prep ?? null);
    if (data.ambition_raise) setAmbitionRaise(data.ambition_raise);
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

  const ambitionScenario: AmbitionScenario =
    ambitionRaise.scenarios.find((s) => s.id === ambitionScenarioId) ??
    ambitionRaise.scenarios[0];

  async function seedStarters() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const hasData = expenses.length > 0 || milestones.length > 0;
      const refreshDefaults =
        hasData &&
        window.confirm(
          "Update existing rows to the latest seed-prep planning defaults?\n\nOK = refresh planning amounts + YC SAFE valuation/% (keeps Raised on milestones).\nCancel = only add missing vendors / fill $0 expense rows."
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
        setNotice("Seed-prep defaults already applied. Edit rows to match real invoices/receipts.");
      } else {
        setNotice(
          `Applied seed-prep plan: +${seeded?.expenses_created ?? 0}/~${seeded?.expenses_updated ?? 0} expenses, +${seeded?.milestones_created ?? 0}/~${seeded?.milestones_updated ?? 0} milestones. Paste receipt URLs on paid lines.`
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Seed failed");
    } finally {
      setBusy(false);
    }
  }

  async function refreshThisMonth() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "refresh_month" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Refresh failed");
      applyDashboard(data);
      const result = data.refresh_month as { created?: number; skipped?: number } | undefined;
      setNotice(
        `Monthly OPEX refresh: +${result?.created ?? 0} new lines this month (${result?.skipped ?? 0} skipped — already present or non-monthly).`
      );
      setPanel("expenses");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh failed");
    } finally {
      setBusy(false);
    }
  }

  async function uploadReceiptImage(file: File) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = new FormData();
      body.append("file", file);
      if (editingExpenseId) body.append("expense_id", editingExpenseId);
      const res = await fetch("/api/finance/receipts/upload", {
        method: "POST",
        credentials: "include",
        body,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? "Upload failed");
      const url = String(data.invoice_url ?? "");
      if (!url) throw new Error("Upload returned no URL");
      setExpenseForm((f) => ({
        ...f,
        invoice_url: url,
        payment_method: f.payment_method || "venmo",
      }));
      setNotice("Receipt image uploaded — save the expense to keep it on this row.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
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
      const targetCents = parseUsdToCents(milestoneForm.target_usd);
      let valuationCents: number | null = null;
      if (milestoneForm.valuation_usd.trim()) {
        valuationCents = parseUsdToCents(milestoneForm.valuation_usd);
      }
      let equityPct: number | null = null;
      if (milestoneForm.equity_pct.trim()) {
        equityPct = Number(milestoneForm.equity_pct);
        if (!Number.isFinite(equityPct) || equityPct < 0 || equityPct > 100) {
          throw new Error("Equity % must be 0–100");
        }
      } else if (valuationCents && valuationCents > 0) {
        equityPct = equityPctFromAskAndValuation(targetCents, valuationCents);
      }

      const payload = {
        title: milestoneForm.title,
        round_type: milestoneForm.round_type,
        target_amount_cents: targetCents,
        raised_amount_cents: parseUsdToCents(milestoneForm.raised_usd || "0"),
        status: milestoneForm.status,
        target_date: milestoneForm.target_date || null,
        closed_date: milestoneForm.closed_date || null,
        sort_order: Number(milestoneForm.sort_order) || 0,
        criteria: milestoneForm.criteria || null,
        notes: milestoneForm.notes || null,
        valuation_cents: valuationCents,
        equity_pct: equityPct,
        instrument: milestoneForm.instrument || null,
        safe_status: milestoneForm.safe_status || null,
        safe_doc_url: milestoneForm.safe_doc_url || null,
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
    <div className="esi-ops-ledger__body">
      <header className="esi-ops-ledger__hero">
            <p className="esi-ops-ledger__eyebrow">Internal · burn · revenue · raise</p>
            <h1 className="esi-ops-ledger__title">Company ledger</h1>
            <p className="esi-ops-ledger__lede">
              Track expenses, beta revenue, YC SAFE seed terms, and fundraising — live source of
              truth for deck numbers. Signed in as {adminEmail}.
            </p>
          <div className="esi-ops-ledger__actions">
            <button
              type="button"
              className="esi-ops-ledger__btn"
              onClick={() => void load()}
              disabled={loading || busy}
            >
              Refresh
            </button>
            <button
              type="button"
              className="esi-ops-ledger__btn"
              onClick={() => void refreshThisMonth()}
              disabled={busy}
            >
              Refresh this month
            </button>
            <button
              type="button"
              className="esi-ops-ledger__btn esi-ops-ledger__btn--accent"
              onClick={() => void seedStarters()}
              disabled={busy}
            >
              Apply seed-prep defaults
            </button>
          </div>
      </header>

      {error ? <p className="esi-ops-ledger__msg esi-ops-ledger__msg--error">{error}</p> : null}
      {notice ? <p className="esi-ops-ledger__msg esi-ops-ledger__msg--ok">{notice}</p> : null}


      {loading ? (
        <p className="esi-ops-ledger__empty">Loading ledger…</p>
      ) : (
        <>
          <div className="esi-ops-ledger__stats">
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
              label="Post-money valuation"
              value={formatUsdFromCents(
                summary?.seed_valuation_cents ??
                  seedPrep?.seed_post_money_valuation_cents ??
                  0
              )}
              hint={`${summary?.seed_equity_pct ?? seedPrep?.seed_equity_pct ?? 10}% equity · ${
                INSTRUMENT_LABELS[
                  (summary?.seed_instrument as SafeInstrument) ||
                    seedPrep?.seed_instrument ||
                    "yc_post_money_safe"
                ]
              }`}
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
              label="Beta revenue (this mo)"
              value={centsToUsd(summary?.revenue_mrr_cents ?? 0)}
              hint={`${summary?.revenue_count ?? 0} Stripe/manual rows · total ${centsToUsd(summary?.revenue_total_cents ?? 0)}`}
            />
          </div>

          {seedPrep ? (
            <section className="esi-ops-ledger__section" aria-labelledby="seed-prep">
              <h2 id="seed-prep" className="esi-ops-ledger__section-title">
                Raise · how much &amp; why
              </h2>

              <div className="esi-ops-ledger__tabs" role="tablist" aria-label="Raise plan">
                <button
                  type="button"
                  role="tab"
                  aria-selected={raiseTab === "working"}
                  className={`esi-ops-ledger__tab${raiseTab === "working" ? " is-active" : ""}`}
                  onClick={() => setRaiseTab("working")}
                >
                  Working plan
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={raiseTab === "ambition"}
                  className={`esi-ops-ledger__tab${raiseTab === "ambition" ? " is-active" : ""}`}
                  onClick={() => setRaiseTab("ambition")}
                >
                  Ambition cases
                </button>
              </div>

              {raiseTab === "working" ? (
                <>
                  <p className="esi-ops-ledger__thesis">{seedPrep.thesis}</p>

                  <div className="esi-ops-ledger__grid">
                    <div>
                      <p className="esi-ops-ledger__subhead">Raise ladder</p>
                      <ul className="esi-ops-ledger__ladder">
                        <li>
                          <strong>Bootstrap</strong> {formatUsdFromCents(1_500_000)} · cover infra
                          now
                        </li>
                        <li>
                          <strong>Friends &amp; family</strong>{" "}
                          {formatUsdFromCents(seedPrep.bridge_ask_cents)} · optional bridge
                        </li>
                        <li>
                          <strong>Seed</strong> {formatUsdFromCents(seedPrep.seed_ask_cents)} on{" "}
                          {formatUsdFromCents(seedPrep.seed_post_money_valuation_cents)} post · ≈
                          {seedPrep.seed_equity_pct}% · {seedPrep.runway_months} mo
                        </li>
                      </ul>
                      <p className="esi-ops-ledger__meta">
                        Planning burn today ≈{" "}
                        {formatUsdFromCents(seedPrep.current_monthly_burn_cents)}
                        /mo. At 1,000 paid: lead share{" "}
                        {formatUsdFromCents(seedPrep.lead_share_at_goal_cents)}/mo funded from MRR.
                        Beta Stripe cash auto-posts to Revenue; Head Lead mark-paid posts payroll
                        OPEX (paste receipt URL when paying).
                      </p>
                    </div>

                    <div>
                      <p className="esi-ops-ledger__subhead">YC SAFE application</p>
                      <ul className="esi-ops-ledger__ladder">
                        <li>
                          <strong>Instrument</strong>{" "}
                          {INSTRUMENT_LABELS[seedPrep.yc_safe.instrument]}
                        </li>
                        <li>
                          <strong>Ask</strong> {formatUsdFromCents(seedPrep.yc_safe.ask_cents)} ·{" "}
                          <strong>Valuation</strong>{" "}
                          {formatUsdFromCents(seedPrep.yc_safe.post_money_valuation_cents)} ·{" "}
                          <strong>~{seedPrep.yc_safe.equity_pct}%</strong> given up
                        </li>
                        <li>
                          <strong>Status</strong>{" "}
                          {SAFE_STATUS_LABELS[
                            (summary?.seed_safe_status as SafeStatus) || seedPrep.yc_safe.status
                          ]}{" "}
                          — edit on the Seed milestone
                        </li>
                      </ul>
                      <p className="esi-ops-ledger__meta">{seedPrep.yc_safe.notes}</p>
                    </div>
                  </div>

                  <div className="esi-ops-ledger__grid">
                    <div>
                      <p className="esi-ops-ledger__subhead">
                        Use of funds ({seedPrep.seed_ask_label})
                      </p>
                      <div className="esi-ops-ledger__bars">
                        {seedPrep.use_of_funds.map((line) => (
                          <div key={line.id} className="esi-ops-ledger__bar">
                            <div className="esi-ops-ledger__bar-meta">
                              <span className="esi-ops-ledger__bar-label">
                                {line.label} · {line.pct}%
                              </span>
                              <span className="esi-ops-ledger__bar-value">
                                {formatUsdFromCents(line.amount_cents)}
                              </span>
                            </div>
                            <div className="esi-ops-ledger__bar-track" aria-hidden>
                              <div
                                className="esi-ops-ledger__bar-fill"
                                style={{ width: `${line.pct}%` }}
                              />
                            </div>
                            <p className="esi-ops-ledger__bar-detail">{line.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="esi-ops-ledger__subhead">Proof points before opening seed</p>
                  <ul className="esi-ops-ledger__proof">
                    {seedPrep.proof_points.map((p) => (
                      <li key={p.id}>
                        <strong>{p.label}</strong>
                        <span>{p.target}</span>
                        <em>{p.why}</em>
                      </li>
                    ))}
                  </ul>

                  <ol className="esi-ops-ledger__ladder">
                    {seedPrep.narrative.map((line) => (
                      <li key={line.slice(0, 48)}>{line}</li>
                    ))}
                  </ol>
                </>
              ) : (
                <>
                  <p className="esi-ops-ledger__thesis">{ambitionRaise.thesis}</p>
                  <p className="esi-ops-ledger__meta">{ambitionRaise.disclaimer}</p>

                  <div
                    className="esi-ops-ledger__tabs esi-ops-ledger__tabs--ambition"
                    role="tablist"
                    aria-label="Ambition scenarios"
                  >
                    {ambitionRaise.scenarios.map((scenario) => (
                      <button
                        key={scenario.id}
                        type="button"
                        role="tab"
                        aria-selected={ambitionScenario.id === scenario.id}
                        className={`esi-ops-ledger__tab${
                          ambitionScenario.id === scenario.id ? " is-active" : ""
                        }`}
                        onClick={() => setAmbitionScenarioId(scenario.id)}
                      >
                        {scenario.short_tab}
                      </button>
                    ))}
                  </div>

                  <p className="esi-ops-ledger__subhead">
                    {AMBITION_ROUND_LABELS[ambitionScenario.round]} · {ambitionScenario.label}
                  </p>
                  <p className="esi-ops-ledger__thesis">{ambitionScenario.thesis}</p>

                  <div className="esi-ops-ledger__grid">
                    <div>
                      <p className="esi-ops-ledger__subhead">Raise ladder</p>
                      <ul className="esi-ops-ledger__ladder">
                        {ambitionScenario.raise_ladder.map((step) => (
                          <li key={step.id}>
                            <strong>{step.label}</strong> {step.detail}
                          </li>
                        ))}
                      </ul>
                      <p className="esi-ops-ledger__meta">
                        Planning burn if spent evenly ≈{" "}
                        {formatUsdFromCents(ambitionScenario.target_monthly_burn_cents)}
                        /mo over {ambitionScenario.runway_months} months. Ownership sold in-round ≈
                        {ambitionScenario.equity_pct}%.
                      </p>
                    </div>

                    <div>
                      <p className="esi-ops-ledger__subhead">Round terms</p>
                      <ul className="esi-ops-ledger__ladder">
                        <li>
                          <strong>Instrument</strong> {ambitionScenario.instrument_label}
                        </li>
                        <li>
                          <strong>Ask</strong> {formatUsdFromCents(ambitionScenario.ask_cents)} ·{" "}
                          <strong>Valuation</strong>{" "}
                          {formatUsdFromCents(ambitionScenario.post_money_valuation_cents)} ·{" "}
                          <strong>~{ambitionScenario.equity_pct}%</strong> given up
                        </li>
                        <li>
                          <strong>Label</strong> {ambitionScenario.ask_label}
                        </li>
                      </ul>
                      <p className="esi-ops-ledger__meta">{ambitionScenario.instrument_notes}</p>
                    </div>
                  </div>

                  <div className="esi-ops-ledger__grid">
                    <div>
                      <p className="esi-ops-ledger__subhead">
                        Use of funds ({ambitionScenario.ask_label})
                      </p>
                      <div className="esi-ops-ledger__bars">
                        {ambitionScenario.use_of_funds.map((line) => (
                          <div key={line.id} className="esi-ops-ledger__bar">
                            <div className="esi-ops-ledger__bar-meta">
                              <span className="esi-ops-ledger__bar-label">
                                {line.label} · {line.pct}%
                              </span>
                              <span className="esi-ops-ledger__bar-value">
                                {formatUsdFromCents(line.amount_cents)}
                              </span>
                            </div>
                            <div className="esi-ops-ledger__bar-track" aria-hidden>
                              <div
                                className="esi-ops-ledger__bar-fill"
                                style={{ width: `${line.pct}%` }}
                              />
                            </div>
                            <p className="esi-ops-ledger__bar-detail">{line.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="esi-ops-ledger__subhead">Investor return math (constant 10%)</p>
                      <ul className="esi-ops-ledger__ladder">
                        {ambitionScenario.return_paths.map((rp) => (
                          <li key={rp.multiple}>
                            <strong>{rp.multiple}× on check</strong> → company ≈{" "}
                            {formatUsdFromCents(rp.exit_valuation_cents)} · investor proceeds ≈{" "}
                            {formatUsdFromCents(rp.investor_proceeds_cents)}
                            <span className="esi-ops-ledger__bar-detail">
                              {rp.path} {rp.comps_anchor}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="esi-ops-ledger__meta">
                        At ~10% ownership, {ambitionScenario.return_paths[0]?.multiple}× on the
                        check needs a company mark ≈{" "}
                        {ambitionScenario.return_paths[0]?.multiple}× post-money;{" "}
                        {ambitionScenario.return_paths[1]?.multiple}× needs ≈
                        {ambitionScenario.return_paths[1]?.multiple}× post-money. Further dilution
                        is not modeled.
                      </p>
                    </div>
                  </div>

                  <p className="esi-ops-ledger__subhead">Comps</p>
                  <ul className="esi-ops-ledger__proof">
                    {ambitionScenario.comps.map((c) => (
                      <li key={c.id}>
                        <strong>{c.name}</strong>
                        <span>{c.outcome}</span>
                        <em>{c.relevance}</em>
                      </li>
                    ))}
                  </ul>

                  <p className="esi-ops-ledger__subhead">Case for this valuation</p>
                  <ol className="esi-ops-ledger__ladder">
                    {ambitionScenario.case_for_valuation.map((line) => (
                      <li key={line.slice(0, 56)}>{line}</li>
                    ))}
                  </ol>

                  <p className="esi-ops-ledger__subhead">Proof points before opening</p>
                  <ul className="esi-ops-ledger__proof">
                    {ambitionScenario.proof_points.map((p) => (
                      <li key={p.id}>
                        <strong>{p.label}</strong>
                        <span>{p.target}</span>
                        <em>{p.why}</em>
                      </li>
                    ))}
                  </ul>

                  <ol className="esi-ops-ledger__ladder">
                    {ambitionScenario.narrative.map((line) => (
                      <li key={line.slice(0, 48)}>{line}</li>
                    ))}
                  </ol>
                </>
              )}
            </section>
          ) : null}

          {summary && summary.by_category.length > 0 ? (
            <section className="esi-ops-ledger__section" aria-labelledby="finance-by-cat">
              <h2 id="finance-by-cat" className="esi-ops-ledger__section-title">
                Spend by category
              </h2>
              <div className="esi-ops-ledger__bars">
                {summary.by_category.map((row) => {
                  const pct = Math.round((row.amount_cents / categoryMax) * 100);
                  return (
                    <div key={row.category} className="esi-ops-ledger__bar">
                      <div className="esi-ops-ledger__bar-meta">
                        <span className="esi-ops-ledger__bar-label">
                          {CATEGORY_LABELS[row.category]} · {row.count}
                        </span>
                        <span className="esi-ops-ledger__bar-value">{centsToUsd(row.amount_cents)}</span>
                      </div>
                      <div className="esi-ops-ledger__bar-track" aria-hidden>
                        <div className="esi-ops-ledger__bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {empty ? (
            <section className="esi-ops-ledger__section">
              <h2 className="esi-ops-ledger__section-title">Load seed-prep defaults</h2>
              <p className="esi-ops-ledger__empty">
                Applies realistic burn for domain, Supabase, Vercel, AI, Stripe, Resend, Workspace,
                legal, and Head Lead share — plus bootstrap / F&amp;F / <strong>$2.0M seed</strong>{" "}
                milestones with use-of-funds. Then replace estimates with your real invoices.
              </p>
              <button
                type="button"
                className="esi-ops-ledger__btn esi-ops-ledger__btn--accent"
                onClick={() => void seedStarters()}
                disabled={busy}
              >
                Apply seed-prep defaults
              </button>
            </section>
          ) : null}

          <div className="esi-ops-ledger__tabs" role="tablist" aria-label="Finance panels">
            <button
              type="button"
              role="tab"
              aria-selected={panel === "expenses"}
              className={`esi-ops-ledger__tab${panel === "expenses" ? " is-active" : ""}`}
              onClick={() => setPanel("expenses")}
            >
              Expenses
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "revenue"}
              className={`esi-ops-ledger__tab${panel === "revenue" ? " is-active" : ""}`}
              onClick={() => setPanel("revenue")}
            >
              Revenue
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "milestones"}
              className={`esi-ops-ledger__tab${panel === "milestones" ? " is-active" : ""}`}
              onClick={() => setPanel("milestones")}
            >
              Fundraising
            </button>
          </div>

          {panel === "expenses" ? (
            <div className="esi-ops-ledger__layout">
              <section className="esi-ops-ledger__section">
                <h2 className="esi-ops-ledger__section-title">Ledger</h2>
                {expenses.length === 0 ? (
                  <p className="esi-ops-ledger__empty">No expenses yet.</p>
                ) : (
                  <ul className="esi-ops-ledger__list">
                    {expenses.map((row) => (
                      <li key={row.id} className="esi-ops-ledger__item">
                        {row.invoice_url && isReceiptImageUrl(row.invoice_url) ? (
                          <a
                            className="esi-ops-ledger__receipt-thumb"
                            href={row.invoice_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Open receipt"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={row.invoice_url} alt="" />
                          </a>
                        ) : null}
                        <button
                          type="button"
                          className="esi-ops-ledger__row"
                          onClick={() => {
                            setEditingExpenseId(row.id);
                            setExpenseForm(expenseToForm(row));
                          }}
                        >
                          <span className="esi-ops-ledger__row-title">{row.vendor}</span>
                          <span className="esi-ops-ledger__row-meta">
                            {CATEGORY_LABELS[row.category]} · {CYCLE_LABELS[row.billing_cycle]} ·{" "}
                            {row.incurred_on}
                            {row.invoice_url ? " · receipt" : ""}
                          </span>
                        </button>
                        <div className="esi-ops-ledger__row-side">
                          <span className="esi-ops-ledger__row-meta">{row.status}</span>
                          <strong>{centsToUsd(row.amount_cents)}</strong>
                          {row.invoice_url ? (
                            <a
                              className="esi-ops-ledger__btn"
                              href={row.invoice_url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Receipt
                            </a>
                          ) : null}
                          <button
                            type="button"
                            className="esi-ops-ledger__btn"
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

              <section className="esi-ops-ledger__section">
                <h2 className="esi-ops-ledger__section-title">
                  {editingExpenseId ? "Edit expense" : "Add expense"}
                </h2>
                <form
                  className="esi-ops-ledger__form"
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
                  <div className="esi-ops-ledger__row2">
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
                  <div className="esi-ops-ledger__row2">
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
                  <div className="esi-ops-ledger__row2">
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
                        placeholder="Venmo / company card"
                      />
                    </label>
                  </div>
                  <label>
                    Invoice / receipt URL
                    <input
                      value={expenseForm.invoice_url}
                      onChange={(e) =>
                        setExpenseForm((f) => ({ ...f, invoice_url: e.target.value }))
                      }
                      placeholder="https://… or upload a Venmo screenshot below"
                    />
                  </label>
                  <label className="esi-ops-ledger__file">
                    Upload receipt image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void uploadReceiptImage(file);
                      }}
                    />
                  </label>
                  {expenseForm.invoice_url && isReceiptImageUrl(expenseForm.invoice_url) ? (
                    <div className="esi-ops-ledger__receipt-preview">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={expenseForm.invoice_url} alt="Receipt preview" />
                      <a href={expenseForm.invoice_url} target="_blank" rel="noreferrer">
                        Open full size
                      </a>
                    </div>
                  ) : null}
                  <label>
                    Notes
                    <textarea
                      value={expenseForm.notes}
                      onChange={(e) => setExpenseForm((f) => ({ ...f, notes: e.target.value }))}
                      rows={3}
                    />
                  </label>
                  <div className="esi-ops-ledger__actions">
                    <button type="submit" className="esi-ops-ledger__btn esi-ops-ledger__btn--accent" disabled={busy}>
                      {editingExpenseId ? "Save expense" : "Add expense"}
                    </button>
                    {editingExpenseId ? (
                      <button
                        type="button"
                        className="esi-ops-ledger__btn"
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
          ) : panel === "revenue" ? (
            <div className="esi-ops-ledger__layout">
              <section className="esi-ops-ledger__section">
                <h2 className="esi-ops-ledger__section-title">Beta &amp; other revenue</h2>
                <p className="esi-ops-ledger__meta">
                  Stripe <code>invoice.paid</code> auto-posts here when beta seats pay. Head Lead
                  mark-paid posts payroll on the Expenses tab at the same time — attach receipts
                  there.
                </p>
                {revenue.length === 0 ? (
                  <p className="esi-ops-ledger__empty">
                    No revenue rows yet. They appear automatically when beta subscriptions pay.
                  </p>
                ) : (
                  <ul className="esi-ops-ledger__list">
                    {revenue.map((row) => (
                      <li key={row.id} className="esi-ops-ledger__item">
                        <div className="esi-ops-ledger__row">
                          <span className="esi-ops-ledger__row-title">
                            {row.description || row.category}
                          </span>
                          <span className="esi-ops-ledger__row-meta">
                            {row.source} · {row.category} · {row.received_on}
                            {row.invoice_url ? " · invoice" : ""}
                          </span>
                        </div>
                        <div className="esi-ops-ledger__row-side">
                          <strong>{centsToUsd(row.amount_cents)}</strong>
                          {row.invoice_url ? (
                            <a
                              className="esi-ops-ledger__btn"
                              href={row.invoice_url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open
                            </a>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          ) : (
            <div className="esi-ops-ledger__layout">
              <section className="esi-ops-ledger__section">
                <h2 className="esi-ops-ledger__section-title">Milestones</h2>
                {milestones.length === 0 ? (
                  <p className="esi-ops-ledger__empty">No fundraising milestones yet.</p>
                ) : (
                  <ul className="esi-ops-ledger__list">
                    {milestones.map((row) => {
                      const pct =
                        row.target_amount_cents > 0
                          ? Math.min(
                              100,
                              Math.round((row.raised_amount_cents / row.target_amount_cents) * 100)
                            )
                          : 0;
                      return (
                        <li key={row.id} className="esi-ops-ledger__item esi-ops-ledger__item">
                          <button
                            type="button"
                            className="esi-ops-ledger__row"
                            onClick={() => {
                              setEditingMilestoneId(row.id);
                              setMilestoneForm(milestoneToForm(row));
                            }}
                          >
                            <span className="esi-ops-ledger__row-title">{row.title}</span>
                            <span className="esi-ops-ledger__row-meta">
                              {ROUND_LABELS[row.round_type]} · {centsToUsd(row.raised_amount_cents)} /{" "}
                              {centsToUsd(row.target_amount_cents)}
                              {row.valuation_cents != null
                                ? ` · ${formatUsdFromCents(row.valuation_cents)} post`
                                : ""}
                              {row.equity_pct != null ? ` · ${row.equity_pct}%` : ""}
                              {row.safe_status
                                ? ` · SAFE ${SAFE_STATUS_LABELS[row.safe_status] ?? row.safe_status}`
                                : ""}
                            </span>
                            <div className="esi-ops-ledger__bar-track" aria-hidden>
                              <div className="esi-ops-ledger__bar-fill" style={{ width: `${pct}%` }} />
                            </div>
                          </button>
                          <div className="esi-ops-ledger__row-side">
                            <span className="esi-ops-ledger__row-meta">{row.status}</span>
                            <button
                              type="button"
                              className="esi-ops-ledger__btn"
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

              <section className="esi-ops-ledger__section">
                <h2 className="esi-ops-ledger__section-title">
                  {editingMilestoneId ? "Edit milestone" : "Add milestone"}
                </h2>
                <form
                  className="esi-ops-ledger__form"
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
                  <div className="esi-ops-ledger__row2">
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
                  <div className="esi-ops-ledger__row2">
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
                  <div className="esi-ops-ledger__row2">
                    <label>
                      Post-money valuation (USD)
                      <input
                        value={milestoneForm.valuation_usd}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({ ...f, valuation_usd: e.target.value }))
                        }
                        inputMode="decimal"
                        placeholder="20000000"
                      />
                    </label>
                    <label>
                      Equity % given up
                      <input
                        value={milestoneForm.equity_pct}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({ ...f, equity_pct: e.target.value }))
                        }
                        inputMode="decimal"
                        placeholder="auto from ask ÷ valuation"
                      />
                    </label>
                  </div>
                  <div className="esi-ops-ledger__row2">
                    <label>
                      Instrument
                      <select
                        value={milestoneForm.instrument}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({
                            ...f,
                            instrument: e.target.value as SafeInstrument | "",
                          }))
                        }
                      >
                        <option value="">—</option>
                        {SAFE_INSTRUMENTS.map((i) => (
                          <option key={i} value={i}>
                            {INSTRUMENT_LABELS[i]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      YC SAFE / application status
                      <select
                        value={milestoneForm.safe_status}
                        onChange={(e) =>
                          setMilestoneForm((f) => ({
                            ...f,
                            safe_status: e.target.value as SafeStatus | "",
                          }))
                        }
                      >
                        <option value="">—</option>
                        {SAFE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {SAFE_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label>
                    SAFE / application doc URL
                    <input
                      value={milestoneForm.safe_doc_url}
                      onChange={(e) =>
                        setMilestoneForm((f) => ({ ...f, safe_doc_url: e.target.value }))
                      }
                      placeholder="https://… (YC app, signed SAFE, data room)"
                    />
                  </label>
                  <div className="esi-ops-ledger__row2">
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
                  <div className="esi-ops-ledger__actions">
                    <button type="submit" className="esi-ops-ledger__btn esi-ops-ledger__btn--accent" disabled={busy}>
                      {editingMilestoneId ? "Save milestone" : "Add milestone"}
                    </button>
                    {editingMilestoneId ? (
                      <button
                        type="button"
                        className="esi-ops-ledger__btn"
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
