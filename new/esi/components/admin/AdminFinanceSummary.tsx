import "@/app/admin-analytics.css";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { DueVendorSummary, FinanceSummary } from "@/lib/db/company-finance";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import { formatUsdFromCents } from "@/lib/finance/seed-prep";

type SummaryPayload = {
  summary: FinanceSummary;
  due_vendors?: DueVendorSummary[];
};

function StatCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: string;
}) {
  return (
    <div
      className="esi-admin-stat"
      style={accent ? ({ "--stat-accent": accent } as React.CSSProperties) : undefined}
    >
      <p className="esi-admin-stat__label">{label}</p>
      <p className="esi-admin-stat__value">{value}</p>
      {hint ? <p className="esi-admin-stat__hint">{hint}</p> : null}
    </div>
  );
}

function dueVendorHint(vendors: DueVendorSummary[]): string {
  if (!vendors.length) return "No open dues";
  const top = vendors.slice(0, 3).map((v) => {
    const amt = formatUsdFromCents(v.amount_cents);
    return `${v.vendor} ${amt}`;
  });
  const more = vendors.length > 3 ? ` · +${vendors.length - 3} more` : "";
  return `${top.join(" · ")}${more}`;
}

export function AdminFinanceSummary({
  adminEmail,
  variant = "admin",
}: {
  adminEmail: string;
  /** `dashboard` = portfolio /dashboard; `admin` = Admin OS strip. */
  variant?: "admin" | "dashboard";
}) {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/finance?view=summary", { credentials: "include" });
      const data = (await res.json().catch(() => ({}))) as SummaryPayload & {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not load company finance");
        setSummary(null);
        return;
      }
      setSummary(data.summary ?? null);
    } catch {
      setError("Network error loading company finance");
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dueVendors = summary?.due_vendors ?? [];
  const resend = dueVendors.find((v) => v.vendor.toLowerCase() === "resend");
  const sectionClass =
    variant === "dashboard"
      ? "esi-admin__panel esi-admin-finance-summary esi-portfolio-finance"
      : "esi-admin__panel esi-admin-finance-summary";

  return (
    <section className={sectionClass} aria-label="Company finance">
      <div className="esi-admin-finance-summary__head">
        <div>
          <p className="esi-admin__panel-note">Company finance · OPEX · Admins only</p>
          <h2 className="esi-admin__panel-title">Burn, runway, and open dues</h2>
          <p className="esi-admin__lede" style={{ margin: "0.35rem 0 0" }}>
            Live ledger summary for {adminEmail}. Full CRUD stays on the opaque ledger.
          </p>
        </div>
        <div className="esi-admin-finance-summary__actions">
          <button type="button" className="esi-admin__refresh" onClick={() => void load()} disabled={loading}>
            {loading ? "Loading…" : "Refresh"}
          </button>
          {variant === "dashboard" ? (
            <Link href="/admin/finance" className="esi-admin__refresh">
              Finance →
            </Link>
          ) : null}
          <Link href={OPS_LEDGER_PATH} className="esi-admin__refresh">
            Open ledger →
          </Link>
        </div>
      </div>

      {error ? (
        <p className="esi-admin__error" role="alert" style={{ marginTop: "0.75rem" }}>
          {error}
        </p>
      ) : null}

      <div className="esi-admin__stats" style={{ marginTop: "0.85rem", marginBottom: 0 }}>
        <StatCard
          label="Est. monthly burn"
          value={summary ? formatUsdFromCents(summary.monthly_burn_cents) : "—"}
          hint="Paid + due monthly / yearly / usage"
          accent="#0f766e"
        />
        <StatCard
          label="Runway"
          value={
            summary?.runway_months_estimate != null
              ? `~${summary.runway_months_estimate} mo`
              : "—"
          }
          hint="If open raises close at target"
          accent="#1d4ed8"
        />
        <StatCard
          label="Open dues"
          value={summary ? formatUsdFromCents(summary.due_cents) : "—"}
          hint={dueVendorHint(dueVendors)}
          accent="#b45309"
        />
        <StatCard
          label="Resend"
          value={resend ? formatUsdFromCents(resend.amount_cents) : summary ? "$0" : "—"}
          hint={
            resend
              ? resend.notes?.includes("Aug 12")
                ? "Transactional Pro · cancels Aug 12"
                : "Transactional email · due"
              : "No due Resend row"
          }
          accent="#7c2d12"
        />
        <StatCard
          label="Gap to seed"
          value={summary ? formatUsdFromCents(summary.gap_to_seed_cents) : "—"}
          hint={
            summary
              ? `Ask ${formatUsdFromCents(summary.seed_ask_cents)} · beta MRR ${formatUsdFromCents(summary.revenue_mrr_cents)}`
              : undefined
          }
          accent="#4c1d95"
        />
      </div>
    </section>
  );
}
