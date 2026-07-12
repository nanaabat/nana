"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";
import type { PerformanceCycle, PerformanceReview } from "@/lib/db/performance";
import {
  SUBJECT_FRAMEWORKS,
  TESTER_DISCOUNT_LADDER,
  TESTER_DISCOUNT_LADDER_VERSION,
  PERFORMANCE_LAWS_GLOBAL,
  bandLabel,
  discountForBand,
  type PerformanceBand,
  type PerformanceSubjectKind,
  type SubjectFramework,
} from "@/lib/performance/frameworks";

type Props = { adminEmail: string };

const PANELS: { id: PerformanceSubjectKind; label: string }[] = [
  { id: "employee", label: "Employees" },
  { id: "tester", label: "Testers" },
  { id: "founder", label: "Founders" },
  { id: "advisor", label: "Advisors" },
  { id: "vc_lens", label: "VC lens" },
];

export function AdminPerformanceConsole({ adminEmail }: Props) {
  const console = getConsole("performance");
  const [panel, setPanel] = useState<PerformanceSubjectKind>("employee");
  const [cycles, setCycles] = useState<PerformanceCycle[]>([]);
  const [cycleId, setCycleId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [laws, setLaws] = useState(PERFORMANCE_LAWS_GLOBAL);
  const [ladder, setLadder] = useState(TESTER_DISCOUNT_LADDER);
  const [ladderVersion, setLadderVersion] = useState(TESTER_DISCOUNT_LADDER_VERSION);
  const [frameworks, setFrameworks] =
    useState<Record<PerformanceSubjectKind, SubjectFramework>>(SUBJECT_FRAMEWORKS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newLabel, setNewLabel] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");

  const [subjectKey, setSubjectKey] = useState("");
  const [subjectLabel, setSubjectLabel] = useState("");
  const [band, setBand] = useState<PerformanceBand>("developing");
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [submission, setSubmission] = useState<Record<string, string>>({});
  const [calibrated, setCalibrated] = useState(false);
  const [calibratedBy, setCalibratedBy] = useState("");

  const framework = frameworks[panel];

  const load = useCallback(async (preferCycle?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const q = preferCycle ? `?cycle_id=${encodeURIComponent(preferCycle)}` : "";
      const res = await fetch(`/api/admin/performance${q}`, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Could not load performance");
        return;
      }
      if (data.frameworks) setFrameworks(data.frameworks);
      if (data.laws) setLaws(data.laws);
      if (data.discount_ladder) setLadder(data.discount_ladder);
      if (typeof data.ladder_version === "string") setLadderVersion(data.ladder_version);
      setCycles((data.cycles as PerformanceCycle[]) ?? []);
      setCycleId((data.active_cycle_id as string | null) ?? null);
      setReviews((data.reviews as PerformanceReview[]) ?? []);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("panel", panel);
    window.history.replaceState({}, "", url.toString());
  }, [panel]);

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const item of framework.checklist) {
      next[item.id] = checklist[item.id] ?? false;
    }
    setChecklist(next);
    const sub: Record<string, string> = {};
    for (const p of framework.submissionPrompts) {
      sub[p.id] = submission[p.id] ?? "";
    }
    setSubmission(sub);
    setSubjectKey("");
    setSubjectLabel("");
    setCalibrated(false);
    setCalibratedBy("");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional panel switch reset
  }, [panel]);

  const panelReviews = useMemo(
    () => reviews.filter((r) => r.subject_kind === panel),
    [reviews, panel],
  );

  async function createCycle() {
    if (!newLabel || !newStart || !newEnd) {
      setError("Cycle needs label + dates");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "create_cycle",
          label: newLabel,
          starts_on: newStart,
          ends_on: newEnd,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Create failed");
        return;
      }
      setNewLabel("");
      await load(data.cycle?.id);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function saveReview(recordDiscount: boolean) {
    if (!cycleId) {
      setError("Create or select a cycle first");
      return;
    }
    if (!subjectKey.trim()) {
      setError(
        panel === "tester" || panel === "employee" || panel === "advisor"
          ? "Email / subject key required"
          : "Subject key required",
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "upsert_review",
          cycle_id: cycleId,
          subject_kind: panel,
          subject_key: subjectKey,
          subject_label: subjectLabel || null,
          band,
          checklist,
          submission,
          calibrated,
          calibrated_by: calibrated ? calibratedBy : null,
          record_discount: recordDiscount && panel === "tester",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Save failed");
        return;
      }
      await load(cycleId);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  function loadReviewIntoForm(r: PerformanceReview) {
    setSubjectKey(r.subject_key);
    setSubjectLabel(r.subject_label ?? "");
    if (r.band) setBand(r.band);
    setChecklist(r.checklist ?? {});
    setSubmission(r.submission ?? {});
    setCalibrated(r.calibrated);
    setCalibratedBy(r.calibrated_by ?? "");
  }

  const discount = discountForBand(band);

  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <div className="esi-admin__range" role="tablist" aria-label="Performance lenses">
          {PANELS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={panel === p.id}
              className={`esi-admin__refresh${panel === p.id ? " is-active" : ""}`}
              onClick={() => setPanel(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      }
    >
      {error ? (
        <p className="esi-admin__error" role="alert" style={{ margin: "0 1.25rem" }}>
          {error}
        </p>
      ) : null}

      <section className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1.15rem" }}>
        <p className="esi-admin__panel-title">Esi Laws</p>
        <p className="esi-admin__lede">
          How we work. Open a cycle, write the packet, mark the checklist, second reader
          calibrates, rewards follow the published ladder ({ladderVersion}). Bands stay
          provisional until calibrated.
        </p>
        <ol style={{ margin: "0.75rem 0 0", paddingLeft: 18 }}>
          {laws.map((law) => (
            <li key={law.id} style={{ marginBottom: 8 }}>
              <strong>{law.title}</strong>{" "}
              <span style={{ opacity: 0.55, fontSize: 12 }}>· {law.practice}</span>
              <div style={{ fontSize: 14, opacity: 0.85 }}>{law.body}</div>
            </li>
          ))}
        </ol>
      </section>

      <section className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1.15rem" }}>
        <p className="esi-admin__panel-title">Cycle</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <select
            value={cycleId ?? ""}
            disabled={loading || busy}
            onChange={(e) => {
              const id = e.target.value || null;
              setCycleId(id);
              void load(id);
            }}
          >
            {!cycles.length ? <option value="">No cycles yet</option> : null}
            {cycles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} · {c.starts_on} → {c.ends_on} ({c.status})
              </option>
            ))}
          </select>
          {cycleId ? (
            <select
              disabled={busy}
              value={cycles.find((c) => c.id === cycleId)?.status ?? "open"}
              onChange={(e) => {
                void (async () => {
                  setBusy(true);
                  try {
                    await fetch("/api/admin/performance", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      credentials: "include",
                      body: JSON.stringify({
                        action: "set_cycle_status",
                        cycle_id: cycleId,
                        status: e.target.value,
                      }),
                    });
                    await load(cycleId);
                  } finally {
                    setBusy(false);
                  }
                })();
              }}
            >
              <option value="open">open</option>
              <option value="calibrating">calibrating</option>
              <option value="closed">closed</option>
            </select>
          ) : null}
          <Link href="/admin/people" className="esi-admin__refresh">
            People →
          </Link>
          <Link href="/admin/testers" className="esi-admin__refresh">
            Testers →
          </Link>
          <Link href="/admin/finance" className="esi-admin__refresh">
            Finance →
          </Link>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 12,
            alignItems: "flex-end",
          }}
        >
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            New cycle label
            <input
              value={newLabel}
              placeholder="2026 Q3"
              disabled={busy}
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Starts
            <input
              type="date"
              value={newStart}
              disabled={busy}
              onChange={(e) => setNewStart(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Ends
            <input
              type="date"
              value={newEnd}
              disabled={busy}
              onChange={(e) => setNewEnd(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="esi-admin__refresh"
            disabled={busy}
            onClick={() => void createCycle()}
          >
            Open cycle
          </button>
        </div>
      </section>

      <section className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1.15rem" }}>
        <p className="esi-admin__panel-title">{framework.label}</p>
        <p className="esi-admin__lede">{framework.blurb}</p>
        <ul style={{ margin: "0.65rem 0 0", paddingLeft: 18 }}>
          {framework.laws.map((law) => (
            <li key={law.id} style={{ marginBottom: 6 }}>
              <strong>{law.title}</strong>{" "}
              <span style={{ opacity: 0.55, fontSize: 12 }}>· {law.practice}</span>
              <div style={{ fontSize: 14 }}>{law.body}</div>
            </li>
          ))}
        </ul>

        {panel === "tester" ? (
          <div style={{ marginTop: 14 }}>
            <p className="esi-admin__panel-note">
              Published discount ladder · {ladderVersion} (not live Stripe yet)
            </p>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 8 }}>
              <thead>
                <tr style={{ textAlign: "left", opacity: 0.7 }}>
                  <th style={{ padding: "4px 6px" }}>Band</th>
                  <th style={{ padding: "4px 6px" }}>Discount</th>
                  <th style={{ padding: "4px 6px" }}>Rule</th>
                </tr>
              </thead>
              <tbody>
                {ladder.map((row) => (
                  <tr key={row.band} style={{ borderTop: "1px solid rgba(128,128,128,0.2)" }}>
                    <td style={{ padding: "6px" }}>{bandLabel(row.band)}</td>
                    <td style={{ padding: "6px" }}>{row.discountPercent}%</td>
                    <td style={{ padding: "6px", opacity: 0.85 }}>{row.rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="esi-admin__lede" style={{ marginTop: 8, fontSize: 13 }}>
              Current form band → <strong>{discount.label}</strong> ({discount.discountPercent}%).
              Recording entitlement writes to{" "}
              <code>esi_tester_discount_entitlements</code> for when we offer GA pricing in writing.
            </p>
          </div>
        ) : null}
      </section>

      <section className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1.15rem" }}>
        <p className="esi-admin__panel-title">Submission packet</p>
        <div style={{ display: "grid", gap: 10, maxWidth: 640 }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Subject key (email or id)
            <input
              value={subjectKey}
              placeholder={
                panel === "founder" ? "founder@tryesi.com" : "person@example.com"
              }
              disabled={busy}
              onChange={(e) => setSubjectKey(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Display name
            <input
              value={subjectLabel}
              disabled={busy}
              onChange={(e) => setSubjectLabel(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Band {calibrated ? "" : "(provisional until calibrated)"}
            <select
              value={band}
              disabled={busy}
              onChange={(e) => setBand(e.target.value as PerformanceBand)}
            >
              {(
                ["needs_focus", "developing", "strong", "exceptional"] as PerformanceBand[]
              ).map((b) => (
                <option key={b} value={b}>
                  {bandLabel(b)}
                </option>
              ))}
            </select>
          </label>

          <div>
            <p className="esi-admin__panel-note">Checklist</p>
            <ul style={{ listStyle: "none", margin: "0.4rem 0 0", padding: 0 }}>
              {framework.checklist.map((item) => (
                <li key={item.id} style={{ marginBottom: 6 }}>
                  <label className="esi-admin-cal__todo" style={{ display: "flex", gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[item.id])}
                      disabled={busy}
                      onChange={(e) =>
                        setChecklist((prev) => ({ ...prev, [item.id]: e.target.checked }))
                      }
                    />
                    <span>
                      <strong>{item.label}</strong>
                      {item.required ? " *" : ""}
                      <br />
                      <span style={{ fontSize: 13, opacity: 0.75 }}>{item.detail}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          {framework.submissionPrompts.map((p) => (
            <label key={p.id} style={{ display: "grid", gap: 4, fontSize: 13 }}>
              {p.label}
              {p.required ? " *" : ""}
              <textarea
                rows={3}
                value={submission[p.id] ?? ""}
                placeholder={p.hint}
                disabled={busy}
                onChange={(e) =>
                  setSubmission((prev) => ({ ...prev, [p.id]: e.target.value }))
                }
              />
            </label>
          ))}

          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input
              type="checkbox"
              checked={calibrated}
              disabled={busy}
              onChange={(e) => setCalibrated(e.target.checked)}
            />
            Calibrated — band sticks (requires second reader)
          </label>
          {calibrated ? (
            <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
              Second reader email *
              <input
                value={calibratedBy}
                placeholder="peer-admin@tryesi.com"
                disabled={busy}
                onChange={(e) => setCalibratedBy(e.target.value)}
              />
            </label>
          ) : null}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="esi-admin__refresh"
              disabled={busy || loading}
              onClick={() => void saveReview(false)}
            >
              Save packet
            </button>
            {panel === "tester" ? (
              <button
                type="button"
                className="esi-admin__refresh"
                disabled={busy || loading || !calibrated}
                onClick={() => void saveReview(true)}
              >
                Save + record discount entitlement
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="esi-admin__panel" style={{ margin: "0 1.25rem 2rem", padding: "1.15rem" }}>
        <p className="esi-admin__panel-title">Packets this cycle · {framework.label}</p>
        {loading ? (
          <p className="esi-admin__lede">Loading…</p>
        ) : !panelReviews.length ? (
          <p className="esi-admin__lede">No packets yet for this lens.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {panelReviews.map((r) => (
              <li
                key={r.id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  alignItems: "center",
                  padding: "0.5rem 0",
                  borderTop: "1px solid rgba(128,128,128,0.18)",
                }}
              >
                <strong>{r.subject_label || r.subject_key}</strong>
                <span style={{ fontSize: 12, opacity: 0.65 }}>{r.subject_key}</span>
                <span style={{ fontSize: 12 }}>
                  {r.band ? bandLabel(r.band) : "—"}
                  {r.discount_percent != null ? ` · ${r.discount_percent}%` : ""}
                  {r.calibrated
                    ? ` · calibrated${r.calibrated_by ? ` by ${r.calibrated_by}` : ""}`
                    : " · provisional"}
                </span>
                <button
                  type="button"
                  className="esi-admin__refresh"
                  onClick={() => loadReviewIntoForm(r)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="esi-admin__refresh"
                  disabled={busy}
                  onClick={() => {
                    void (async () => {
                      setBusy(true);
                      try {
                        await fetch("/api/admin/performance", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({ action: "delete_review", id: r.id }),
                        });
                        await load(cycleId);
                      } finally {
                        setBusy(false);
                      }
                    })();
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminConsoleShell>
  );
}
