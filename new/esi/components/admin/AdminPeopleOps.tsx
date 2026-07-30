"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  PersonOnboardingItem,
  PersonEvent,
  PersonRelationship,
  PersonRow,
  PersonStatus,
} from "@/lib/db/people";
import type { PersonCompensation } from "@/lib/db/people-compensation";
import { formatUsdFromCents } from "@/lib/db/people-compensation";
import type { UsaEmploymentChecklistItem } from "@/lib/people/us-employment";

type Panel = "directory" | "employees" | "founders" | "contractors" | "detail";

const STATUS_LABELS: Record<PersonStatus, string> = {
  offer_accepted: "Offer accepted",
  onboarding: "Onboarding",
  active: "Active",
  leave: "Leave",
  ended: "Ended",
  alumni: "Alumni",
};

const REL_LABELS: Record<PersonRelationship, string> = {
  employee: "Employee",
  contractor: "Contractor",
  intern: "Intern",
  advisor: "Advisor",
  founder: "Founder",
};

export function AdminPeopleOps({ adminEmail }: { adminEmail: string }) {
  const [panel, setPanel] = useState<Panel>("directory");
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PersonRow | null>(null);
  const [onboarding, setOnboarding] = useState<PersonOnboardingItem[]>([]);
  const [events, setEvents] = useState<PersonEvent[]>([]);
  const [compensation, setCompensation] = useState<PersonCompensation | null>(null);
  const [usaTemplate, setUsaTemplate] = useState<UsaEmploymentChecklistItem[]>([]);
  const [salaryUsd, setSalaryUsd] = useState("");
  const [bonusPct, setBonusPct] = useState("");
  const [equityPct, setEquityPct] = useState("");
  const [workState, setWorkState] = useState("");
  const [empClass, setEmpClass] = useState("w2");
  const [equityType, setEquityType] = useState("none");
  const [vestingMonths, setVestingMonths] = useState("48");
  const [cliffMonths, setCliffMonths] = useState("12");
  const [usaChecks, setUsaChecks] = useState<Record<string, boolean>>({});
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDept, setNewDept] = useState("Engineering");
  const [newRel, setNewRel] = useState<PersonRelationship>("employee");

  const loadList = useCallback(async () => {
    setError(null);
    const relationship =
      panel === "employees"
        ? "employee"
        : panel === "founders"
          ? "founder"
          : panel === "contractors"
            ? "contractor"
            : "all";
    const params = new URLSearchParams();
    if (relationship !== "all") params.set("relationship", relationship);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/admin/people?${params}`, { credentials: "include" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || data.error || "Could not load people");
      return;
    }
    setPeople(data.people ?? []);
  }, [panel, statusFilter, q]);

  const loadDetail = useCallback(async (id: string) => {
    setError(null);
    const res = await fetch(`/api/admin/people?id=${encodeURIComponent(id)}`, {
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || data.error || "Could not load person");
      return;
    }
    setSelected(data.person);
    setOnboarding(data.onboarding ?? []);
    setEvents(data.events ?? []);
    const comp = (data.compensation as PersonCompensation | null) ?? null;
    setCompensation(comp);
    setUsaTemplate((data.usa_checklist_template as UsaEmploymentChecklistItem[]) ?? []);
    setSalaryUsd(
      comp?.base_salary_cents != null ? String(Math.round(comp.base_salary_cents / 100)) : "",
    );
    setBonusPct(
      comp?.bonus_target_percent != null ? String(comp.bonus_target_percent) : "",
    );
    setEquityPct(comp?.equity_percent != null ? String(comp.equity_percent) : "");
    setWorkState(comp?.work_state ?? "");
    setEmpClass(comp?.employment_class ?? "w2");
    setEquityType(comp?.equity_type ?? "none");
    setVestingMonths(String(comp?.vesting_months ?? 48));
    setCliffMonths(String(comp?.cliff_months ?? 12));
    setUsaChecks(comp?.usa_checklist ?? {});
    setPanel("detail");
  }, []);

  useEffect(() => {
    if (panel !== "detail") void loadList();
  }, [panel, loadList]);

  const counts = useMemo(() => {
    const employees = people.filter((p) => p.relationship === "employee").length;
    const contractors = people.filter((p) => p.relationship === "contractor").length;
    const founders = people.filter((p) => p.relationship === "founder").length;
    const onboardingN = people.filter((p) =>
      ["offer_accepted", "onboarding"].includes(p.status),
    ).length;
    return { employees, contractors, founders, onboardingN, total: people.length };
  }, [people]);

  async function saveCompensation() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const salaryNum = salaryUsd.trim() === "" ? null : Number(salaryUsd);
      const bonusNum = bonusPct.trim() === "" ? null : Number(bonusPct);
      const equityNum = equityPct.trim() === "" ? null : Number(equityPct);
      const res = await fetch("/api/admin/people", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_compensation",
          id: selected.id,
          patch: {
            employment_class: empClass,
            work_country: "US",
            work_state: workState.trim() || null,
            base_salary_cents:
              salaryNum == null || Number.isNaN(salaryNum)
                ? null
                : Math.round(salaryNum * 100),
            bonus_target_percent:
              bonusNum == null || Number.isNaN(bonusNum) ? null : bonusNum,
            equity_type: equityType,
            equity_percent:
              equityNum == null || Number.isNaN(equityNum) ? null : equityNum,
            vesting_months: Number(vestingMonths) || 48,
            cliff_months: Number(cliffMonths) || 12,
            usa_checklist: usaChecks,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Could not save compensation");
        return;
      }
      setCompensation(data.compensation);
      setMsg("Compensation saved");
    } finally {
      setBusy(false);
    }
  }

  async function syncHeadLeads() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/people", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_head_leads" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Sync failed");
        return;
      }
      setMsg(`Synced ${data.synced ?? 0} Head Lead(s) into People`);
      await loadList();
    } finally {
      setBusy(false);
    }
  }

  async function createPerson() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/people", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail,
          displayName: newName,
          title: newTitle || null,
          department: newDept || null,
          relationship: newRel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Create failed");
        return;
      }
      setCreateOpen(false);
      setNewEmail("");
      setNewName("");
      setNewTitle("");
      setSelectedId(data.person.id);
      await loadDetail(data.person.id);
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: PersonStatus) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/people", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: selected.id,
          patch: { status },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Update failed");
        return;
      }
      setSelected(data.person);
      await loadDetail(selected.id);
    } finally {
      setBusy(false);
    }
  }

  async function toggleOnboarding(item: PersonOnboardingItem) {
    setBusy(true);
    try {
      const next = item.status === "done" ? "todo" : "done";
      const res = await fetch("/api/admin/people", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "onboarding", itemId: item.id, status: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Onboarding update failed");
        return;
      }
      if (selected) await loadDetail(selected.id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-admin__panel" style={{ padding: "1.25rem" }}>
      <div className="esi-admin__controls" style={{ marginBottom: "1rem", flexWrap: "wrap", gap: 8 }}>
        <div className="esi-admin__range" role="tablist" aria-label="People panels">
          {(
            [
              ["directory", "Directory"],
              ["employees", "Employees"],
              ["founders", "Founders"],
              ["contractors", "Contractors"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`esi-admin__refresh${panel === id ? " is-active" : ""}`}
              onClick={() => {
                setPanel(id);
                setSelectedId(null);
                setSelected(null);
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="esi-admin__refresh"
            disabled={busy}
            onClick={() => void (panel === "detail" && selected ? loadDetail(selected.id) : loadList())}
          >
            Refresh
          </button>
          <button
            type="button"
            className="esi-admin__refresh"
            disabled={busy}
            onClick={() => setCreateOpen((v) => !v)}
          >
            Add person
          </button>
          {panel === "contractors" || panel === "directory" ? (
            <button
              type="button"
              className="esi-admin__refresh"
              disabled={busy}
              onClick={() => void syncHeadLeads()}
            >
              Sync Head Leads
            </button>
          ) : null}
        </div>
        <span className="esi-admin__status" title={adminEmail}>
          People Ops · works for Esi
        </span>
      </div>

      {panel !== "detail" ? (
        <p className="esi-admin__lede" style={{ marginBottom: "1rem" }}>
          Company directory for employees, founders, contractors, and advisors. Compensation
          (salary, bonus, equity) lives on each person and rolls into Finance. Head Leads sync as
          contractors; payouts stay under Growth.
          {counts.total ? (
            <>
              {" "}
              · {counts.total} shown · {counts.founders} founders · {counts.onboardingN} in
              onboarding
            </>
          ) : null}
        </p>
      ) : null}

      {error ? <p className="esi-admin__error">{error}</p> : null}
      {msg ? <p className="esi-admin__status">{msg}</p> : null}

      {createOpen ? (
        <div className="esi-admin__panel" style={{ marginBottom: "1rem", padding: "1rem" }}>
          <p className="esi-admin__panel-title">Add person</p>
          <div style={{ display: "grid", gap: 8, maxWidth: 420 }}>
            <input
              className="esi-admin__input"
              placeholder="Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <input
              className="esi-admin__input"
              placeholder="Display name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <input
              className="esi-admin__input"
              placeholder="Title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <input
              className="esi-admin__input"
              placeholder="Department"
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
            />
            <select
              className="esi-admin__input"
              value={newRel}
              onChange={(e) => setNewRel(e.target.value as PersonRelationship)}
            >
              {Object.entries(REL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="esi-admin__refresh"
              disabled={busy || !newEmail || !newName}
              onClick={() => void createPerson()}
            >
              Create
            </button>
          </div>
        </div>
      ) : null}

      {panel === "detail" && selected ? (
        <div className="esi-admin__grid">
          <div className="esi-admin__panel" style={{ padding: "1rem" }}>
            <button
              type="button"
              className="esi-admin__refresh"
              style={{ marginBottom: 12 }}
              onClick={() => {
                setPanel("directory");
                setSelected(null);
              }}
            >
              ← Directory
            </button>
            <h2 className="esi-admin__panel-title">{selected.display_name}</h2>
            <p className="esi-admin__lede">
              {selected.email} · {REL_LABELS[selected.relationship]} ·{" "}
              {STATUS_LABELS[selected.status]}
            </p>
            <p style={{ marginTop: 8 }}>
              {selected.title || "No title"}
              {selected.department ? ` · ${selected.department}` : ""}
              {selected.start_date ? ` · starts ${selected.start_date}` : ""}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
              {(
                ["offer_accepted", "onboarding", "active", "leave", "ended", "alumni"] as PersonStatus[]
              ).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`esi-admin__refresh${selected.status === s ? " is-active" : ""}`}
                  disabled={busy || selected.status === s}
                  onClick={() => void setStatus(s)}
                >
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 8 }}>
              {selected.careers_application_id ? (
                <Link
                  href={`/admin/application?q=${encodeURIComponent(selected.email)}`}
                  className="esi-admin__refresh"
                >
                  Careers application →
                </Link>
              ) : null}
              {selected.head_lead_id ? (
                <Link href="/admin/growth?panel=leads" className="esi-admin__refresh">
                  Head Lead roster →
                </Link>
              ) : null}
              <Link href="/admin/access" className="esi-admin__refresh">
                Access →
              </Link>
              <Link href="/admin/testers" className="esi-admin__refresh">
                Testers →
              </Link>
            </div>
            {selected.notes ? (
              <p style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{selected.notes}</p>
            ) : null}

            <div style={{ marginTop: 20 }}>
              <p className="esi-admin__panel-title">US compensation &amp; equity</p>
              <p className="esi-admin__lede" style={{ fontSize: 13 }}>
                Salary, bonus target, equity vesting. Also rolls into Finance payroll view.
                {compensation?.base_salary_cents != null
                  ? ` Currently ${formatUsdFromCents(compensation.base_salary_cents)} base.`
                  : ""}
              </p>
              <div
                style={{
                  display: "grid",
                  gap: 8,
                  maxWidth: 520,
                  marginTop: 10,
                }}
              >
                <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                  Employment class
                  <select
                    className="esi-admin__input"
                    value={empClass}
                    disabled={busy}
                    onChange={(e) => setEmpClass(e.target.value)}
                  >
                    <option value="w2">W-2 employee</option>
                    <option value="1099">1099 contractor</option>
                    <option value="founder_equity">Founder (equity + optional draw)</option>
                    <option value="advisor_equity">Advisor equity</option>
                  </select>
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                  Work state (US)
                  <input
                    className="esi-admin__input"
                    value={workState}
                    placeholder="CA"
                    disabled={busy}
                    onChange={(e) => setWorkState(e.target.value)}
                  />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                  Base salary (USD / year)
                  <input
                    className="esi-admin__input"
                    value={salaryUsd}
                    placeholder="120000"
                    disabled={busy}
                    onChange={(e) => setSalaryUsd(e.target.value)}
                  />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                  Bonus target (%)
                  <input
                    className="esi-admin__input"
                    value={bonusPct}
                    placeholder="10"
                    disabled={busy}
                    onChange={(e) => setBonusPct(e.target.value)}
                  />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                  Equity type
                  <select
                    className="esi-admin__input"
                    value={equityType}
                    disabled={busy}
                    onChange={(e) => setEquityType(e.target.value)}
                  >
                    <option value="none">None</option>
                    <option value="options">Options</option>
                    <option value="rsu">RSU</option>
                    <option value="shares">Shares</option>
                    <option value="percent">Ownership %</option>
                  </select>
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                  Equity % (fully diluted)
                  <input
                    className="esi-admin__input"
                    value={equityPct}
                    placeholder="1.5"
                    disabled={busy}
                    onChange={(e) => setEquityPct(e.target.value)}
                  />
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <label style={{ display: "grid", gap: 4, fontSize: 13, flex: 1 }}>
                    Vesting months
                    <input
                      className="esi-admin__input"
                      value={vestingMonths}
                      disabled={busy}
                      onChange={(e) => setVestingMonths(e.target.value)}
                    />
                  </label>
                  <label style={{ display: "grid", gap: 4, fontSize: 13, flex: 1 }}>
                    Cliff months
                    <input
                      className="esi-admin__input"
                      value={cliffMonths}
                      disabled={busy}
                      onChange={(e) => setCliffMonths(e.target.value)}
                    />
                  </label>
                </div>
                <p className="esi-admin__panel-note">US onboarding docs checklist</p>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {usaTemplate.map((item) => (
                    <li key={item.id} style={{ marginBottom: 6 }}>
                      <label style={{ display: "flex", gap: 8, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(usaChecks[item.id])}
                          disabled={busy}
                          onChange={(e) =>
                            setUsaChecks((prev) => ({
                              ...prev,
                              [item.id]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          <strong>{item.label}</strong>
                          <br />
                          <span style={{ opacity: 0.75 }}>{item.detail}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="esi-admin__refresh"
                  disabled={busy}
                  onClick={() => void saveCompensation()}
                >
                  Save compensation
                </button>
                <Link href="/admin/finance" className="esi-admin__refresh">
                  View Finance payroll rollup →
                </Link>
              </div>
            </div>
          </div>

          <div className="esi-admin__panel" style={{ padding: "1rem" }}>
            <p className="esi-admin__panel-title">Onboarding</p>
            <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0" }}>
              {onboarding.map((item) => (
                <li
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 0",
                    borderBottom: "1px solid rgba(128,128,128,0.2)",
                  }}
                >
                  <button
                    type="button"
                    className="esi-admin__refresh"
                    disabled={busy}
                    onClick={() => void toggleOnboarding(item)}
                  >
                    {item.status === "done" ? "Done" : item.status === "skipped" ? "Skipped" : "Todo"}
                  </button>
                  <span style={{ opacity: item.status === "done" ? 0.55 : 1 }}>{item.label}</span>
                </li>
              ))}
              {!onboarding.length ? <li>No checklist items</li> : null}
            </ul>
          </div>

          <div className="esi-admin__panel" style={{ padding: "1rem", gridColumn: "1 / -1" }}>
            <p className="esi-admin__panel-title">Activity</p>
            <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0" }}>
              {events.map((ev) => (
                <li key={ev.id} style={{ padding: "6px 0", fontSize: 13 }}>
                  <span style={{ opacity: 0.65 }}>
                    {new Date(ev.created_at).toLocaleString()}
                    {ev.actor_email ? ` · ${ev.actor_email}` : ""}
                  </span>
                  <div>{ev.summary}</div>
                </li>
              ))}
              {!events.length ? <li>No events yet</li> : null}
            </ul>
          </div>
        </div>
      ) : (
        <>
          <div
            className="esi-admin__controls"
            style={{ marginBottom: 12, gap: 8, flexWrap: "wrap" }}
          >
            <input
              className="esi-admin__input"
              placeholder="Search name, email, title…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void loadList();
              }}
              style={{ minWidth: 220 }}
            />
            <select
              className="esi-admin__input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button type="button" className="esi-admin__refresh" onClick={() => void loadList()}>
              Search
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="esi-admin-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th align="left" style={{ padding: "8px 12px" }}>
                    Name
                  </th>
                  <th align="left" style={{ padding: "8px 12px" }}>
                    Email
                  </th>
                  <th align="left" style={{ padding: "8px 12px" }}>
                    Role
                  </th>
                  <th align="left" style={{ padding: "8px 12px" }}>
                    Type
                  </th>
                  <th align="left" style={{ padding: "8px 12px" }}>
                    Status
                  </th>
                  <th align="left" style={{ padding: "8px 12px" }}>
                    Dept
                  </th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr
                    key={p.id}
                    style={{
                      cursor: "pointer",
                      background: selectedId === p.id ? "rgba(128,128,128,0.08)" : undefined,
                    }}
                    onClick={() => {
                      setSelectedId(p.id);
                      void loadDetail(p.id);
                    }}
                  >
                    <td style={{ padding: "10px 12px" }}>{p.display_name}</td>
                    <td style={{ padding: "10px 12px" }}>{p.email}</td>
                    <td style={{ padding: "10px 12px" }}>{p.title || "–"}</td>
                    <td style={{ padding: "10px 12px" }}>{REL_LABELS[p.relationship]}</td>
                    <td style={{ padding: "10px 12px" }}>{STATUS_LABELS[p.status]}</td>
                    <td style={{ padding: "10px 12px" }}>{p.department || "–"}</td>
                  </tr>
                ))}
                {!people.length ? (
                  <tr>
                    <td colSpan={6} style={{ padding: "16px 12px", opacity: 0.7 }}>
                      No people yet. Mark someone hired in Careers, sync Head Leads, or add a person.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
