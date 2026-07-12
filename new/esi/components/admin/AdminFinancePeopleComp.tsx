"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PersonRow } from "@/lib/db/people";
import type { PersonCompensation } from "@/lib/db/people-compensation";
import { formatUsdFromCents } from "@/lib/db/people-compensation";

type Row = {
  person: PersonRow;
  compensation: PersonCompensation | null;
};

/**
 * Payroll + equity portfolio rollup for Finance console.
 * Loads People directory (people_ops) and joins compensation when present.
 */
export function AdminFinancePeopleComp({
  canLoadPeople,
}: {
  canLoadPeople: boolean;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!canLoadPeople) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const listRes = await fetch("/api/admin/people?relationship=all", {
          credentials: "include",
        });
        const listData = await listRes.json().catch(() => ({}));
        if (!listRes.ok) {
          if (!cancelled) {
            setError(
              listData.message ||
                "Need people_ops to load payroll rollup from People.",
            );
          }
          return;
        }
        const people = (listData.people as PersonRow[]) ?? [];
        const focus = people.filter((p) =>
          ["employee", "founder", "intern", "advisor"].includes(p.relationship),
        );
        const detailed: Row[] = [];
        for (const person of focus.slice(0, 80)) {
          const res = await fetch(
            `/api/admin/people?id=${encodeURIComponent(person.id)}`,
            { credentials: "include" },
          );
          const data = await res.json().catch(() => ({}));
          if (!res.ok) continue;
          detailed.push({
            person: data.person as PersonRow,
            compensation: (data.compensation as PersonCompensation | null) ?? null,
          });
        }
        if (!cancelled) setRows(detailed);
      } catch {
        if (!cancelled) setError("Could not load people compensation");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canLoadPeople]);

  const totals = useMemo(() => {
    let salary = 0;
    let equityPct = 0;
    let withComp = 0;
    for (const r of rows) {
      if (r.compensation?.base_salary_cents) {
        salary += r.compensation.base_salary_cents;
        withComp += 1;
      }
      if (r.compensation?.equity_percent) {
        equityPct += r.compensation.equity_percent;
      }
    }
    return { salary, equityPct, withComp, monthlyBurn: Math.round(salary / 12) };
  }, [rows]);

  if (!canLoadPeople) {
    return (
      <div className="esi-admin__panel" style={{ padding: "1.1rem", marginTop: "1rem" }}>
        <p className="esi-admin__panel-title">People payroll &amp; equity</p>
        <p className="esi-admin__lede">
          Grant <code>people_ops</code> to load salary / bonus / equity from the People console.
        </p>
      </div>
    );
  }

  return (
    <div className="esi-admin__panel" style={{ padding: "1.1rem", marginTop: "1rem" }}>
      <p className="esi-admin__panel-title">People payroll &amp; equity portfolio</p>
      <p className="esi-admin__lede">
        US employment cash + equity from People (employees, founders, interns, advisors). Edit
        terms on each person; OPEX SaaS burn stays on the ledger above.
      </p>
      {loading ? <p className="esi-admin__lede">Loading people…</p> : null}
      {error ? <p className="esi-admin__error">{error}</p> : null}
      {!loading && !error ? (
        <>
          <p style={{ marginTop: 8, fontSize: 14 }}>
            Annual base total: <strong>{formatUsdFromCents(totals.salary)}</strong>
            {" · "}
            Est. monthly payroll:{" "}
            <strong>{formatUsdFromCents(totals.monthlyBurn)}</strong>
            {" · "}
            Equity % sum (FD): <strong>{totals.equityPct.toFixed(2)}%</strong>
            {" · "}
            {totals.withComp} with salary on file
          </p>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 13,
              marginTop: 12,
            }}
          >
            <thead>
              <tr style={{ textAlign: "left", opacity: 0.7 }}>
                <th style={{ padding: "4px 6px" }}>Person</th>
                <th style={{ padding: "4px 6px" }}>Role</th>
                <th style={{ padding: "4px 6px" }}>Class</th>
                <th style={{ padding: "4px 6px" }}>Salary</th>
                <th style={{ padding: "4px 6px" }}>Bonus %</th>
                <th style={{ padding: "4px 6px" }}>Equity</th>
                <th style={{ padding: "4px 6px" }}>Vest</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ person, compensation: c }) => (
                <tr
                  key={person.id}
                  style={{ borderTop: "1px solid rgba(128,128,128,0.2)" }}
                >
                  <td style={{ padding: "6px" }}>
                    <Link href={`/admin/people`}>{person.display_name}</Link>
                    <div style={{ opacity: 0.6, fontSize: 11 }}>{person.email}</div>
                  </td>
                  <td style={{ padding: "6px" }}>{person.relationship}</td>
                  <td style={{ padding: "6px" }}>{c?.employment_class ?? "—"}</td>
                  <td style={{ padding: "6px" }}>
                    {formatUsdFromCents(c?.base_salary_cents)}
                  </td>
                  <td style={{ padding: "6px" }}>
                    {c?.bonus_target_percent != null ? `${c.bonus_target_percent}%` : "—"}
                  </td>
                  <td style={{ padding: "6px" }}>
                    {c?.equity_percent != null
                      ? `${c.equity_percent}% (${c.equity_type})`
                      : c?.equity_type && c.equity_type !== "none"
                        ? c.equity_type
                        : "—"}
                  </td>
                  <td style={{ padding: "6px" }}>
                    {c
                      ? `${c.vesting_months}m / ${c.cliff_months}m cliff`
                      : "—"}
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={7} style={{ padding: "8px 6px", opacity: 0.7 }}>
                    No employees/founders yet — add them under People.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <div style={{ marginTop: 12 }}>
            <Link href="/admin/people" className="esi-admin__refresh">
              Open People →
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
