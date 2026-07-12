"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  HeadLeadLiveStats,
  HeadLeadPayout,
  HeadLeadPayoutDashboard,
  HeadLeadPayoutPolicy,
} from "@/lib/db/head-lead-payouts";
import { formatUsdCents } from "@/lib/db/head-lead-payouts";

type Props = {
  adminEmail: string;
};

function money(cents: number) {
  return formatUsdCents(cents);
}

export function AdminHeadLeadPayouts({ adminEmail }: Props) {
  const [data, setData] = useState<HeadLeadPayoutDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cohort, setCohort] = useState("HBL-01");
  const [policy, setPolicy] = useState<HeadLeadPayoutPolicy>("as_you_go");
  const [payDollars, setPayDollars] = useState("5");
  const [sendAgreement, setSendAgreement] = useState(true);
  const [lastAgreementNote, setLastAgreementNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/head-leads", { credentials: "include" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Load failed");
      setData(json as HeadLeadPayoutDashboard);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createLead(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setLastAgreementNote(null);
    const dollars = Number(payDollars);
    if (!Number.isFinite(dollars) || dollars <= 0) {
      setError("Enter pay $ per managed tester / month");
      setBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/admin/head-leads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead: {
            display_name: name.trim(),
            email: email.trim(),
            cohort_id: cohort.trim(),
            payout_policy: policy,
            pay_cents_per_recruit: Math.round(dollars * 100),
          },
          send_agreement: sendAgreement,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Create failed");
      if (sendAgreement) {
        if (json.agreement_sent) {
          setLastAgreementNote("Head Lead contract emailed.");
        } else if (json.agreement_email_error) {
          setLastAgreementNote(
            `Lead created, but contract email failed: ${json.agreement_email_error}. Resend from Legal panel.`,
          );
        }
      }
      setName("");
      setEmail("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function accrue() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/head-leads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accrue" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Accrue failed");
      setData(json.dashboard as HeadLeadPayoutDashboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Accrue failed");
    } finally {
      setBusy(false);
    }
  }

  async function setLeadPay(leadId: string, currentCents: number) {
    const raw = window.prompt(
      "Pay $ per managed tester / month (e.g. 5 → $50 for 10 testers):",
      String((currentCents / 100).toFixed(2)),
    );
    if (raw == null) return;
    const dollars = Number(raw);
    if (!Number.isFinite(dollars) || dollars <= 0) {
      setError("Enter a positive dollar amount");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/head-leads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: leadId,
          patch: { pay_cents_per_recruit: Math.round(dollars * 100) },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Update failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function payPayout(payout: HeadLeadPayout, force = false) {
      const receipt = window.prompt(
      "Most payouts are Venmo/ACH — paste receipt / proof-of-payment URL (optional, stored on payroll OPEX):",
      ""
    );
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/head-leads/payouts/${payout.id}/pay`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_method: "manual",
          force,
          invoice_url: receipt?.trim() || undefined,
          notes: `Paid by ${adminEmail}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Pay failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pay failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return <p className="esi-admin__panel-note">Loading Head Lead payouts…</p>;
  }

  const t = data?.totals;

  return (
    <div className="esi-admin-finance">
      <section className="esi-admin__panel" aria-labelledby="hl-overview">
        <h2 id="hl-overview" className="esi-admin__panel-title">
          Head Lead payouts
        </h2>
        <p className="esi-admin__panel-note">
          Earn the <strong>admin-set rate</strong> per tester they recruit and manage each month
          (enter amount below — e.g. $5 → $50 for 10 testers). Accrue monthly,
          then pay when releasable (as-you-go) or when the pod hits 100 (pod-complete). Marking
          paid posts a <strong>payroll</strong> expense to Finance / OPEX.
        </p>
        {error ? (
          <p className="esi-admin__panel-note" role="alert">
            {error}
          </p>
        ) : null}

        {t ? (
          <div className="esi-admin-finance__seed-grid" style={{ marginTop: "1rem" }}>
            <div>
              <p className="esi-admin__panel-note">Gross beta MRR (attributed)</p>
              <p className="esi-admin__panel-title">{money(t.monthly_gross_mrr_cents)}</p>
            </div>
            <div>
              <p className="esi-admin__panel-note">Lead share owed / mo</p>
              <p className="esi-admin__panel-title">{money(t.monthly_owed_cents)}</p>
            </div>
            <div>
              <p className="esi-admin__panel-note">Company keep / mo</p>
              <p className="esi-admin__panel-title">{money(t.monthly_company_keep_cents)}</p>
            </div>
            <div>
              <p className="esi-admin__panel-note">Releasable · Held · Paid YTD</p>
              <p className="esi-admin__panel-title">
                {money(t.releasable_cents)} · {money(t.held_cents)} · {money(t.paid_cents_ytd)}
              </p>
            </div>
          </div>
        ) : null}

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "1.25rem" }}>
          <button
            type="button"
            className="esi-admin__btn"
            disabled={busy}
            onClick={() => void accrue()}
          >
            Accrue this month
          </button>
          <button
            type="button"
            className="esi-admin__btn esi-admin__btn--ghost"
            disabled={busy}
            onClick={() => void load()}
          >
            Refresh
          </button>
        </div>
      </section>

      <section className="esi-admin__panel" aria-labelledby="hl-add">
        <h2 id="hl-add" className="esi-admin__panel-title">
          Add Head Lead
        </h2>
        <form onSubmit={createLead} className="esi-admin-finance__form">
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Cohort ID (invite codes)
            <input
              value={cohort}
              onChange={(e) => setCohort(e.target.value)}
              placeholder="HBL-01"
              required
            />
          </label>
          <label>
            Payout policy
            <select
              value={policy}
              onChange={(e) => setPolicy(e.target.value as HeadLeadPayoutPolicy)}
            >
              <option value="as_you_go">As you go — pay each month accrued</option>
              <option value="pod_complete">Pod complete — hold until 100 recruits</option>
            </select>
          </label>
          <label>
            Pay $ / managed tester / mo
            <input
              type="number"
              min={0.01}
              step={0.01}
              value={payDollars}
              onChange={(e) => setPayDollars(e.target.value)}
              placeholder="e.g. 5"
              required
            />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <input
              type="checkbox"
              checked={sendAgreement}
              onChange={(e) => setSendAgreement(e.target.checked)}
            />
            Email Head Lead contract on create
          </label>
          <button type="submit" className="esi-admin__btn" disabled={busy}>
            Create lead
          </button>
        </form>
        {lastAgreementNote ? (
          <p className="esi-admin__panel-note" role="status">
            {lastAgreementNote}
          </p>
        ) : null}
        <p className="esi-admin__panel-note">
          Accepting a Head Lead in{" "}
          <a href="/admin/application?lane=head_lead">Applications</a> creates the roster, seeds{" "}
          <code>HBL-01</code>…<code>HBL-10</code> invite codes (100 each), and emails the contract.
          Manual create below is for edge cases — match <code>cohort_id</code> so attribution stays
          correct. Attribution flows from checkout →{" "}
          <code>user_subscriptions.invite_code_id</code>. Resend contracts from{" "}
          <strong>Beta program → Legal</strong>.
        </p>
      </section>

      <section className="esi-admin__panel" aria-labelledby="hl-leads">
        <h2 id="hl-leads" className="esi-admin__panel-title">
          Live pods ({data?.leads.length ?? 0})
        </h2>
        {!data?.leads.length ? (
          <p className="esi-admin__panel-note">No leads yet. Add 10 with cohorts HBL-01 … HBL-10.</p>
        ) : (
          <ul className="esi-admin-finance__ladder">
            {data.leads.map((row: HeadLeadLiveStats) => (
              <li key={row.lead.id}>
                <strong>
                  {row.lead.display_name} · {row.lead.cohort_id}
                </strong>
                <span>
                  {" "}
                  {money(row.lead.pay_cents_per_recruit)}/tester · {row.active_recruits}/
                  {row.lead.pod_size} · {money(row.monthly_owed_cents)}/mo ·{" "}
                  {row.lead.payout_policy === "as_you_go" ? "as-you-go" : "pod-complete"} ·{" "}
                  {row.pod_complete ? "pod full" : `${row.pod_progress_pct}%`}
                  {row.existing_payout
                    ? ` · payout ${row.existing_payout.status} (${money(row.existing_payout.amount_cents)})`
                    : " · not accrued yet"}
                </span>
                <button
                  type="button"
                  className="esi-admin__btn esi-admin__btn--ghost"
                  style={{ marginLeft: "0.5rem" }}
                  disabled={busy}
                  onClick={() => void setLeadPay(row.lead.id, row.lead.pay_cents_per_recruit)}
                >
                  Set pay $
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="esi-admin__panel" aria-labelledby="hl-payouts">
        <h2 id="hl-payouts" className="esi-admin__panel-title">
          Payout ledger
        </h2>
        {!data?.payouts.length ? (
          <p className="esi-admin__panel-note">
            No accruals yet. Click <strong>Accrue this month</strong> after leads have
            managed testers.
          </p>
        ) : (
          <ul className="esi-admin-finance__ladder">
            {data.payouts.map((p) => {
              const lead = data.leads.find((l) => l.lead.id === p.lead_id)?.lead;
              const canPay = p.status === "releasable" || p.status === "held";
              return (
                <li key={p.id}>
                  <strong>
                    {lead?.display_name ?? p.lead_id.slice(0, 8)} · {p.period_month.slice(0, 7)}
                  </strong>
                  <span>
                    {" "}
                    {p.notes ? `${p.notes} · ` : ""}
                    {p.active_recruits} recruits · {money(p.amount_cents)} · {p.status}
                    {p.expense_id ? ` · expense ${p.expense_id.slice(0, 8)}…` : ""}
                  </span>
                  {canPay && p.amount_cents > 0 ? (
                    <span style={{ marginLeft: "0.75rem" }}>
                      <button
                        type="button"
                        className="esi-admin__btn"
                        disabled={busy || p.status === "held"}
                        onClick={() => void payPayout(p, false)}
                        title={
                          p.status === "held"
                            ? "Held until pod complete — use Force pay if needed"
                            : "Mark paid + post payroll expense"
                        }
                      >
                        Mark paid
                      </button>
                      {p.status === "held" ? (
                        <button
                          type="button"
                          className="esi-admin__btn esi-admin__btn--ghost"
                          disabled={busy}
                          onClick={() => void payPayout(p, true)}
                          style={{ marginLeft: "0.35rem" }}
                        >
                          Force pay
                        </button>
                      ) : null}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
