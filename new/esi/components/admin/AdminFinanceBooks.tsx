"use client";

import "@/app/admin-analytics.css";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  formatBooksCents,
  type CompanyBooksPack,
  type TeamSheetRow,
} from "@/lib/finance/books";

function localMonth(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="esi-admin-stat">
      <p className="esi-admin-stat__label">{label}</p>
      <p className="esi-admin-stat__value">{value}</p>
      {hint ? <p className="esi-admin-stat__hint">{hint}</p> : null}
    </div>
  );
}

function sectionLabel(section: TeamSheetRow["section"]): string {
  if (section === "team") return "Team";
  if (section === "contractor") return "Contractors";
  return "Former";
}

export function AdminFinanceBooks() {
  const [month, setMonth] = useState(localMonth);
  const [scope, setScope] = useState<"month" | "all">("month");
  const [pack, setPack] = useState<CompanyBooksPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = scope === "all" ? "all" : month;
      const res = await fetch(`/api/finance/books?month=${encodeURIComponent(query)}`, {
        credentials: "include",
      });
      const data = (await res.json().catch(() => ({}))) as CompanyBooksPack & {
        message?: string;
      };
      if (!res.ok) {
        setPack(null);
        setError(data.message ?? "Could not load books");
        return;
      }
      setPack(data);
    } catch {
      setPack(null);
      setError("Network error loading books");
    } finally {
      setLoading(false);
    }
  }, [month, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const sheet = pack?.team_sheet ?? null;

  return (
    <section className="esi-admin__panel esi-books" id="company-books" aria-label="Company books">
      <div className="esi-books__head">
        <div>
          <p className="esi-admin__panel-note">Investor books · cash basis</p>
          <h2 className="esi-admin__panel-title">Books and team sheet</h2>
          <p className="esi-admin__lede esi-books__lede">
            Statements post from the ledger. The team sheet posts from People. Payroll and equity
            tie back to those rows.
          </p>
        </div>
        <button type="button" className="esi-admin__refresh" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      <div className="esi-books__toolbar">
        <label className="esi-books__field">
          Month
          <input
            className="esi-books__month"
            type="month"
            value={month}
            onChange={(event) => {
              setScope("month");
              setMonth(event.target.value || localMonth());
            }}
          />
        </label>
        <button
          type="button"
          className={scope === "month" ? "esi-btn esi-btn--primary" : "esi-btn"}
          aria-pressed={scope === "month"}
          onClick={() => setScope("month")}
        >
          This month
        </button>
        <button
          type="button"
          className={scope === "all" ? "esi-btn esi-btn--primary" : "esi-btn"}
          aria-pressed={scope === "all"}
          onClick={() => setScope("all")}
        >
          All activity
        </button>
      </div>

      {error ? (
        <p className="esi-admin__error" role="alert">
          {error}
        </p>
      ) : null}
      {loading && !pack ? <p className="esi-admin__lede">Building books…</p> : null}

      {pack ? (
        <>
          <p className="esi-books__basis">{pack.basis}</p>
          <div className="esi-admin__stats esi-books__stats">
            <Stat label={pack.period_label} value={formatBooksCents(pack.period_net_cents)} hint="Net income" />
            <Stat
              label="Cash from books"
              value={formatBooksCents(pack.position.cash_cents)}
              hint={
                pack.position.safe_proceeds_cents > 0
                  ? "Includes money received on a closed round."
                  : pack.founder_paid_cents > 0
                    ? `${formatBooksCents(pack.founder_paid_cents)} paid by the founder. Not a raise.`
                    : "Customer payments only. No raise received."
              }
            />
            <Stat
              label="Run-rate burn"
              value={formatBooksCents(pack.run_rate_burn_cents)}
              hint={
                pack.books_runway_months != null
                  ? `${pack.books_runway_months} months of books cash at the latest run-rate through this period`
                  : "Latest run-rate through this period. Books cash is not funding runway."
              }
            />
            <Stat
              label={pack.raise.raised_cents > 0 ? "Seed still to raise" : "Seed ask, not received"}
              value={formatBooksCents(Math.max(0, pack.raise.ask_cents - pack.raise.raised_cents))}
              hint={
                pack.raise.raised_cents > 0
                  ? "Received raise is already in SAFE proceeds."
                  : "Planning figure. No investor money has been wired."
              }
            />
          </div>

          <div className="esi-books__split">
            <div>
              <h3 className="esi-books__title">Profit and loss</h3>
              <div className="esi-books__scroll">
                <table className="esi-books__table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="esi-books__num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pack.pnl.length ? (
                      pack.pnl.map((row) => (
                        <tr key={row.account}>
                          <td>
                            {row.account} {row.name}
                          </td>
                          <td className="esi-books__num">{formatBooksCents(row.amount_cents)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2}>No posted activity in this period.</td>
                      </tr>
                    )}
                    <tr>
                      <td>Net</td>
                      <td className="esi-books__num">{formatBooksCents(pack.period_net_cents)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <h3 className="esi-books__title">Cash</h3>
              <p className="esi-books__meta">
                In {formatBooksCents(pack.cash_in_cents)} · Out {formatBooksCents(pack.cash_out_cents)} · Net{" "}
                {formatBooksCents(pack.period_cash_cents)}
              </p>
              <p className="esi-books__meta">{pack.cash_source_note}</p>
              <div className="esi-books__scroll">
                <table className="esi-books__table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Movement</th>
                      <th className="esi-books__num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pack.cash_movements.length ? (
                      pack.cash_movements.map((row, index) => (
                        <tr key={`${row.date}-${row.memo}-${index}`}>
                          <td>{row.date}</td>
                          <td>
                            {row.direction === "in" ? "In" : "Out"} · {row.memo}
                            {row.source_url ? (
                              <>
                                {" "}
                                <a href={row.source_url} target="_blank" rel="noreferrer">
                                  Receipt
                                </a>
                              </>
                            ) : null}
                          </td>
                          <td className="esi-books__num">{formatBooksCents(row.amount_cents)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3}>No cash movement in this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <h3 className="esi-books__title">Open commitments</h3>
          <p className="esi-books__meta">Due bills. They are not on the P&L until marked paid.</p>
          <div className="esi-books__scroll">
            <table className="esi-books__table">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th className="esi-books__num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {pack.commitments.length ? (
                  pack.commitments.map((row) => (
                    <tr key={row.id}>
                      <td>{row.vendor}</td>
                      <td>{row.category}</td>
                      <td>{row.incurred_on}</td>
                      <td className="esi-books__num">{formatBooksCents(row.amount_cents)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>No open dues.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <h3 className="esi-books__title">Tie-out</h3>
          <ul className="esi-books__checks">
            {pack.checks.map((check) => (
              <li key={check.id}>
                <span className={check.status === "tied" ? "esi-books__pill esi-books__pill--tied" : "esi-books__pill"}>
                  {check.status === "tied" ? "Tied" : "Open"}
                </span>
                <span>
                  <strong>{check.label}.</strong> {check.detail}
                </span>
              </li>
            ))}
          </ul>

          <h3 className="esi-books__title">Team sheet</h3>
          {pack.team_sheet_note ? <p className="esi-books__meta">{pack.team_sheet_note}</p> : null}
          {sheet ? (
            <>
              <p className="esi-books__meta">
                {sheet.founder_owns_all
                  ? "Founder owns 100%. No equity grants are on file."
                  : `Founders ${sheet.founder_count} · founder cash ${formatBooksCents(sheet.founder_annual_cash_cents)} · founder equity ${sheet.founder_equity_percent}%.`}
                {sheet.contractor_count ? ` Contractors ${sheet.contractor_count}.` : " No contractors on payroll."}
                {sheet.rows.some((row) => row.program_share) ? " Head Leads are program share, not team salary." : ""}
              </p>
              <div className="esi-books__scroll">
                <table className="esi-books__table">
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th>Section</th>
                      <th>Class</th>
                      <th className="esi-books__num">Annual cash</th>
                      <th>Equity</th>
                      <th>Vest</th>
                      <th>Start</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row) => (
                      <tr key={row.person_id}>
                        <td>
                          <Link href="/admin/people">{row.name}</Link>
                          <div className="esi-books__sub">
                            {row.title ? `${row.title} · ` : ""}
                            {row.relationship}
                            {row.program_share ? " · program share" : ""}
                          </div>
                        </td>
                        <td>{sectionLabel(row.section)}</td>
                        <td>{row.employment_class ?? "Not set"}</td>
                        <td className="esi-books__num">
                          {row.section === "team" ? formatBooksCents(row.annual_cash_cents) : "Off sheet"}
                        </td>
                        <td>{row.section === "former" ? "Left out" : row.equity_label}</td>
                        <td>{row.vest_label}</td>
                        <td>{row.start_date ?? "Not set"}</td>
                      </tr>
                    ))}
                    {!sheet.rows.length ? (
                      <tr>
                        <td colSpan={7}>No people yet. Add them under People.</td>
                      </tr>
                    ) : null}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>Team annual cash</td>
                      <td className="esi-books__num">{formatBooksCents(sheet.team_annual_cash_cents)}</td>
                      <td colSpan={3}>Equity {sheet.equity_percent}%</td>
                    </tr>
                    <tr>
                      <td colSpan={3}>Booked payroll run-rate</td>
                      <td className="esi-books__num">{formatBooksCents(sheet.ledger_payroll_annual_cents)}</td>
                      <td colSpan={3}>Gap {formatBooksCents(sheet.payroll_gap_cents)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          ) : null}

          <h3 className="esi-books__title">Seed terms on the books</h3>
          <p className="esi-books__meta">
            Ask {formatBooksCents(pack.raise.ask_cents)} · raised {formatBooksCents(pack.raise.raised_cents)} ·
            valuation {pack.raise.valuation_cents != null ? formatBooksCents(pack.raise.valuation_cents) : "Not set"} ·
            equity {pack.raise.equity_pct != null ? `${pack.raise.equity_pct}% offered in the plan` : "Not set"} ·{" "}
            {pack.raise.instrument ?? "Instrument not set"} · {pack.raise.safe_status ?? "Status not set"}
          </p>
          {pack.raise.use_of_funds.length ? (
            <>
              <p className="esi-books__meta">Use of funds follows the seed prep plan.</p>
              <ul className="esi-books__funds">
              {pack.raise.use_of_funds.map((line) => (
                <li key={line.label}>
                  {line.label} {line.pct}% · {formatBooksCents(line.amount_cents)}
                </li>
              ))}
              </ul>
            </>
          ) : null}
          <p className="esi-books__meta">
            Ledger burn on the summary stacks every paid and due month (
            {formatBooksCents(pack.raise.ledger_burn_cents)}). Run-rate uses the latest month
            through the period you are viewing.
          </p>

          <details className="esi-books__journal">
            <summary>Journal for {pack.period_label}</summary>
            <div className="esi-books__scroll">
              <table className="esi-books__table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Account</th>
                    <th>Memo</th>
                    <th className="esi-books__num">Debit</th>
                    <th className="esi-books__num">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {pack.journal.length ? (
                    pack.journal.map((line, index) => (
                      <tr key={`${line.source_id}-${line.account}-${index}`}>
                        <td>{line.date}</td>
                        <td>
                          {line.account} {line.account_name}
                        </td>
                        <td>
                          {line.memo}
                          {line.source_url ? (
                            <>
                              {" "}
                              <a href={line.source_url} target="_blank" rel="noreferrer">
                                Source
                              </a>
                            </>
                          ) : null}
                        </td>
                        <td className="esi-books__num">
                          {line.debit_cents ? formatBooksCents(line.debit_cents) : ""}
                        </td>
                        <td className="esi-books__num">
                          {line.credit_cents ? formatBooksCents(line.credit_cents) : ""}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5}>No journal lines in this period.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : null}
    </section>
  );
}
