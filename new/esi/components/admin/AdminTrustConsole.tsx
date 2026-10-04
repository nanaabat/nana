"use client";

import { useMemo, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";
import type { TrustSnapshot } from "@/lib/trust/snapshot";

const SECTIONS = [
  { id: "controls", label: "Controls" },
  { id: "tests", label: "Tests" },
  { id: "evidence", label: "Evidence" },
  { id: "exceptions", label: "Exceptions" },
  { id: "policies", label: "Policies" },
  { id: "vendors", label: "Vendors" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function isSection(value: string | undefined): value is SectionId {
  return SECTIONS.some((section) => section.id === value);
}

export function AdminTrustConsole({
  adminEmail,
  initial,
  initialSection = "controls",
}: {
  adminEmail: string;
  initial: TrustSnapshot;
  initialSection?: string;
}) {
  const consoleDef = getConsole("trust");
  const [section, setSection] = useState<SectionId>(isSection(initialSection) ? initialSection : "controls");
  const [snapshot, setSnapshot] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [controlKey, setControlKey] = useState(initial.controls[0]?.key || "");
  const [expiresOn, setExpiresOn] = useState("");
  const [vendorNotes, setVendorNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.vendors.map((vendor) => [vendor.key, vendor.notes])),
  );

  const openExceptions = useMemo(
    () => snapshot.exceptions.filter((row) => row.open).length,
    [snapshot.exceptions],
  );

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/trust", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as TrustSnapshot & { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save.");
        return;
      }
      setSnapshot(data);
      if (body.action === "add_exception") setReason("");
    } catch {
      setError("Could not reach Trust.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminConsoleShell
      console={consoleDef}
      adminEmail={adminEmail}
      actions={
        <a className="esi-admin__refresh" href="/admin">
          Admin OS home
        </a>
      }
    >
      <div className="esi-trust">
        <p className="esi-trust__where">
          Find this in Admin OS under Company, card name Trust. Direct path <code>/admin/trust</code>.
        </p>

        {!snapshot.dbReady ? (
          <p className="esi-trust__banner" role="status">
            {snapshot.dbMessage || "Saving is unavailable."} The catalog on this page is already readable.
          </p>
        ) : null}
        {error ? (
          <p className="esi-trust__banner esi-trust__banner--warn" role="alert">
            {error}
          </p>
        ) : null}

        <div className="esi-admin__stats">
          <Stat label="Controls" value={String(snapshot.controls.length)} hint="SOC 2 Security" />
          <Stat label="Automated tests" value={String(snapshot.tests.length)} hint="Run from Tests" />
          <Stat label="Open exceptions" value={String(openExceptions)} hint="Accepted risk" />
          <Stat
            label="Policies"
            value={`${snapshot.policies.filter((p) => p.acknowledgedBy.includes(adminEmail)).length}/${snapshot.policies.length}`}
            hint={`Version ${snapshot.policyVersion}`}
          />
        </div>

        <div className="esi-trust__tabs" role="tablist">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={section === item.id}
              className={section === item.id ? "esi-trust__tab esi-trust__tab--on" : "esi-trust__tab"}
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {section === "controls" ? (
          <section>
            <div className="esi-admin__grid">
              <div className="esi-admin__panel">
                <p className="esi-admin__panel-title">In the system boundary</p>
                <ul className="esi-trust__list">
                  {snapshot.boundary.inScope.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="esi-admin__panel">
                <p className="esi-admin__panel-title">Outside for now</p>
                <ul className="esi-trust__list">
                  {snapshot.boundary.outOfScope.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="esi-admin__panel">
              <p className="esi-admin__panel-title">Risks to keep visible</p>
              <ul className="esi-trust__list">
                {snapshot.risks.map((risk) => (
                  <li key={risk.id}>{risk.title}</li>
                ))}
              </ul>
            </div>
            {snapshot.controls.map((control) => (
              <article key={control.key} className="esi-admin__panel">
                <div className="esi-trust__rowhead">
                  <span className="esi-trust__pill">{control.criteria}</span>
                  <h2 className="esi-admin__panel-title">{control.title}</h2>
                </div>
                <p className="esi-trust__body">{control.statement}</p>
                <p className="esi-admin__panel-note">
                  Owner: {control.owner}. Cadence: {control.cadence}.
                  {control.testKeys.length ? ` Tests: ${control.testKeys.join(", ")}.` : " Evidence is manual until a test is wired."}
                </p>
              </article>
            ))}
          </section>
        ) : null}

        {section === "tests" ? (
          <section className="esi-admin__panel">
            <div className="esi-trust__rowhead">
              <p className="esi-admin__panel-title">Automated checks</p>
              <button
                type="button"
                className="esi-btn esi-btn--primary"
                disabled={busy || !snapshot.dbReady}
                onClick={() => void send({ action: "run_all" })}
              >
                {busy ? "Running" : "Run all"}
              </button>
            </div>
            <p className="esi-admin__panel-note">
              GitHub branch protection needs GITHUB_TOKEN in the server environment. The other two checks run from this app.
            </p>
            <ul className="esi-trust__stack">
              {snapshot.tests.map((test) => (
                <li key={test.key} className="esi-trust__item">
                  <div>
                    <p className="esi-trust__item-title">{test.title}</p>
                    <p className="esi-admin__panel-note">
                      {test.key} · {test.source}
                      {test.last ? ` · Last: ${test.last.summary}` : " · Not run yet"}
                    </p>
                  </div>
                  <div className="esi-trust__item-actions">
                    {test.last ? <StatusPill status={test.last.status} /> : <span className="esi-trust__pill">not run</span>}
                    <button
                      type="button"
                      className="esi-btn esi-btn--ghost"
                      disabled={busy || !snapshot.dbReady}
                      onClick={() => void send({ action: "run_test", testKey: test.key })}
                    >
                      Run
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {section === "evidence" ? (
          <section className="esi-admin__panel">
            <p className="esi-admin__panel-title">Retained runs</p>
            <p className="esi-admin__panel-note">Newest first. These rows are the start of an audit window. Do not delete them from the app.</p>
            {snapshot.evidence.length === 0 ? (
              <p className="esi-admin__empty">No evidence yet. Run a test to store the first snapshot.</p>
            ) : (
              <ul className="esi-trust__stack">
                {snapshot.evidence.map((row) => (
                  <li key={row.id} className="esi-trust__item">
                    <div>
                      <p className="esi-trust__item-title">{row.testKey}</p>
                      <p className="esi-admin__panel-note">
                        {row.summary} · {row.actorEmail} · {formatWhen(row.createdAt)}
                      </p>
                    </div>
                    <StatusPill status={row.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {section === "exceptions" ? (
          <section>
            <form
              className="esi-admin__panel esi-trust__form"
              onSubmit={(event) => {
                event.preventDefault();
                void send({ action: "add_exception", controlKey, reason, expiresOn });
              }}
            >
              <p className="esi-admin__panel-title">Accept a risk</p>
              <label className="esi-trust__label">
                Control
                <select className="esi-trust__field" value={controlKey} onChange={(e) => setControlKey(e.target.value)}>
                  {snapshot.controls.map((control) => (
                    <option key={control.key} value={control.key}>
                      {control.criteria} {control.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="esi-trust__label">
                Why this is accepted
                <textarea
                  className="esi-trust__field"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  minLength={8}
                  maxLength={500}
                  required
                  placeholder="What is unfinished, and why it is acceptable until the expiry"
                />
              </label>
              <label className="esi-trust__label">
                Expires
                <input
                  className="esi-trust__field"
                  type="date"
                  value={expiresOn}
                  onChange={(e) => setExpiresOn(e.target.value)}
                  required
                />
              </label>
              <button type="submit" className="esi-btn esi-btn--primary" disabled={busy || !snapshot.dbReady}>
                Record exception
              </button>
            </form>
            <div className="esi-admin__panel">
              {snapshot.exceptions.length === 0 ? (
                <p className="esi-admin__empty">No exceptions recorded.</p>
              ) : (
                <ul className="esi-trust__stack">
                  {snapshot.exceptions.map((row) => (
                    <li key={row.id} className="esi-trust__item">
                      <div>
                        <p className="esi-trust__item-title">{row.controlKey}</p>
                        <p className="esi-admin__panel-note">
                          {row.reason} · {row.acceptedBy} · expires {row.expiresOn}
                        </p>
                      </div>
                      <span className={row.open ? "esi-trust__pill esi-trust__pill--fail" : "esi-trust__pill"}>
                        {row.open ? "open" : "expired"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ) : null}

        {section === "policies" ? (
          <section>
            {snapshot.policies.map((policy) => {
              const mine = policy.acknowledgedBy.includes(adminEmail);
              return (
                <article key={policy.key} className="esi-admin__panel">
                  <div className="esi-trust__rowhead">
                    <h2 className="esi-admin__panel-title">{policy.title}</h2>
                    <span className={mine ? "esi-trust__pill esi-trust__pill--pass" : "esi-trust__pill"}>
                      {mine ? "Acknowledged" : "Not acknowledged"}
                    </span>
                  </div>
                  <p className="esi-trust__body">{policy.body}</p>
                  <p className="esi-admin__panel-note">
                    Version {snapshot.policyVersion}
                    {policy.acknowledgedBy.length
                      ? `. Acknowledged by ${policy.acknowledgedBy.join(", ")}.`
                      : ""}
                  </p>
                  <button
                    type="button"
                    className="esi-btn esi-btn--primary"
                    disabled={busy || !snapshot.dbReady || mine}
                    onClick={() => void send({ action: "ack_policy", policyKey: policy.key })}
                  >
                    {mine ? "Acknowledged by you" : "I acknowledge this version"}
                  </button>
                </article>
              );
            })}
          </section>
        ) : null}

        {section === "vendors" ? (
          <section>
            {snapshot.vendors.map((vendor) => (
              <article key={vendor.key} className="esi-admin__panel">
                <div className="esi-trust__rowhead">
                  <h2 className="esi-admin__panel-title">{vendor.name}</h2>
                  <span className={vendor.dpaOnFile ? "esi-trust__pill esi-trust__pill--pass" : "esi-trust__pill"}>
                    {vendor.dpaOnFile ? "DPA on file" : "DPA not marked"}
                  </span>
                </div>
                <p className="esi-trust__body">
                  {vendor.role}. Data: {vendor.dataShared}.
                </p>
                <p className="esi-admin__panel-note">
                  {vendor.reviewedOn ? `Last review ${vendor.reviewedOn}.` : "Not reviewed yet."}
                </p>
                <label className="esi-trust__check">
                  <input
                    type="checkbox"
                    checked={vendor.dpaOnFile}
                    disabled={busy || !snapshot.dbReady}
                    onChange={(e) =>
                      void send({
                        action: "review_vendor",
                        vendorKey: vendor.key,
                        dpaOnFile: e.target.checked,
                        notes: vendorNotes[vendor.key] || "",
                        markReviewed: false,
                      })
                    }
                  />
                  DPA is on file
                </label>
                <label className="esi-trust__label">
                  Notes
                  <textarea
                    className="esi-trust__field"
                    value={vendorNotes[vendor.key] || ""}
                    maxLength={500}
                    onChange={(e) => setVendorNotes((prev) => ({ ...prev, [vendor.key]: e.target.value }))}
                  />
                </label>
                <button
                  type="button"
                  className="esi-btn esi-btn--ghost"
                  disabled={busy || !snapshot.dbReady}
                  onClick={() =>
                    void send({
                      action: "review_vendor",
                      vendorKey: vendor.key,
                      dpaOnFile: vendor.dpaOnFile,
                      notes: vendorNotes[vendor.key] || "",
                      markReviewed: true,
                    })
                  }
                >
                  Mark reviewed today
                </button>
              </article>
            ))}
          </section>
        ) : null}
      </div>
    </AdminConsoleShell>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="esi-admin-stat">
      <p className="esi-admin-stat__label">{label}</p>
      <p className="esi-admin-stat__value">{value}</p>
      <p className="esi-admin-stat__hint">{hint}</p>
    </div>
  );
}

function StatusPill({ status }: { status: "pass" | "fail" | "unavailable" }) {
  const cls =
    status === "pass"
      ? "esi-trust__pill esi-trust__pill--pass"
      : status === "fail"
        ? "esi-trust__pill esi-trust__pill--fail"
        : "esi-trust__pill esi-trust__pill--wait";
  return <span className={cls}>{status}</span>;
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}
