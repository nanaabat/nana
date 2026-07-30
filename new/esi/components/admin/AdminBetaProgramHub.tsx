"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminBetaLegal } from "@/components/admin/AdminBetaLegal";
import { AdminBetaRequests } from "@/components/admin/AdminBetaRequests";
import { AdminHeadLeadPayouts } from "@/components/admin/AdminHeadLeadPayouts";
import { BetaHostCalendarPanel } from "@/components/beta/BetaHostCalendarPanel";
import {
  PROGRAM_HUB_PANELS,
  PROGRAM_MINIAPPS,
  VISIBILITY_COPY,
  type ProgramHubPanelId,
  type ProgramMiniappVisibility,
} from "@/lib/beta/program-miniapps";
import type { HeadLeadPayoutDashboard } from "@/lib/db/head-lead-payouts";
import { formatUsdCents } from "@/lib/db/head-lead-payouts";
import type { ProgramMiniappGrant } from "@/lib/db/program-miniapp-access";

type Props = {
  adminEmail: string;
  isHost?: boolean;
  initialPanel?: ProgramHubPanelId;
  onPanelChange?: (panel: ProgramHubPanelId) => void;
};

type MiniappsPayload = {
  grants: ProgramMiniappGrant[];
};

const VIS_ORDER: ProgramMiniappVisibility[] = ["public", "private", "restricted"];

export function AdminBetaProgramHub({
  adminEmail,
  isHost = false,
  initialPanel = "overview",
  onPanelChange,
}: Props) {
  const [panel, setPanel] = useState<ProgramHubPanelId>(initialPanel);
  const [dash, setDash] = useState<HeadLeadPayoutDashboard | null>(null);
  const [grants, setGrants] = useState<ProgramMiniappGrant[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantMiniapp, setGrantMiniapp] = useState("lead-portal");
  const [grantNote, setGrantNote] = useState("");

  useEffect(() => {
    setPanel(initialPanel);
  }, [initialPanel]);

  function goPanel(next: ProgramHubPanelId) {
    setPanel(next);
    onPanelChange?.(next);
  }

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/head-leads", { credentials: "include" });
      const json = await res.json();
      if (res.ok) setDash(json as HeadLeadPayoutDashboard);
    } catch {
      /* overview is best-effort */
    }
  }, []);

  const loadGrants = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/program-miniapps", { credentials: "include" });
      const json = (await res.json()) as MiniappsPayload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Could not load access");
      setGrants(json.grants ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load access");
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (panel === "access" || panel === "miniapps") void loadGrants();
  }, [panel, loadGrants]);

  const restrictedApps = useMemo(
    () => PROGRAM_MINIAPPS.filter((m) => m.visibility === "restricted"),
    [],
  );

  async function addGrant(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/program-miniapps", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grant",
          miniapp_id: grantMiniapp,
          email: grantEmail.trim(),
          note: grantNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Grant failed");
      setGrants(json.grants ?? []);
      setGrantEmail("");
      setGrantNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grant failed");
    } finally {
      setBusy(false);
    }
  }

  async function revokeGrant(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/program-miniapps", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke", grant_id: id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Revoke failed");
      setGrants(json.grants ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-admin-finance esi-beta-program-hub">
      <nav className="esi-admin-finance__switch" role="tablist" aria-label="Beta program panels">
        {PROGRAM_HUB_PANELS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={panel === p.id}
            className={`esi-admin-finance__switch-btn${panel === p.id ? " is-active" : ""}`}
            onClick={() => goPanel(p.id)}
          >
            {p.label}
          </button>
        ))}
      </nav>

      {error && (panel === "access" || panel === "miniapps") ? (
        <p className="esi-admin__panel-note" role="alert">
          {error}
        </p>
      ) : null}

      {panel === "overview" ? (
        <section className="esi-admin__panel" aria-labelledby="bp-overview">
          <h2 id="bp-overview" className="esi-admin__panel-title">
            July Beta program
          </h2>
          <p className="esi-admin__panel-note">
            One hub for Head Leads, paid seats, waitlist marketing, invites, legal contracts,
            calendar, and payouts. Miniapps are <strong>public</strong>, <strong>private</strong>{" "}
            (admins), or <strong>restricted</strong> (specific people).
          </p>

          <div className="esi-admin-finance__seed-grid" style={{ marginTop: "1.25rem" }}>
            <div>
              <p className="esi-admin__panel-note">Goal · paid seats</p>
              <p className="esi-admin__panel-title">1,000</p>
            </div>
            <div>
              <p className="esi-admin__panel-note">Goal · waitlist</p>
              <p className="esi-admin__panel-title">1M</p>
            </div>
            <div>
              <p className="esi-admin__panel-note">Head Leads</p>
              <p className="esi-admin__panel-title">{dash?.totals.active_leads ?? "-"} / 10</p>
            </div>
            <div>
              <p className="esi-admin__panel-note">Attributed active</p>
              <p className="esi-admin__panel-title">{dash?.totals.active_recruits ?? "-"}</p>
            </div>
          </div>

          {dash ? (
            <div className="esi-admin-finance__seed-grid" style={{ marginTop: "1rem" }}>
              <div>
                <p className="esi-admin__panel-note">Gross MRR (attributed)</p>
                <p className="esi-admin__panel-title">
                  {formatUsdCents(dash.totals.monthly_gross_mrr_cents)}
                </p>
              </div>
              <div>
                <p className="esi-admin__panel-note">Lead share / mo</p>
                <p className="esi-admin__panel-title">
                  {formatUsdCents(dash.totals.monthly_owed_cents)}
                </p>
              </div>
              <div>
                <p className="esi-admin__panel-note">Company keep / mo</p>
                <p className="esi-admin__panel-title">
                  {formatUsdCents(dash.totals.monthly_company_keep_cents)}
                </p>
              </div>
              <div>
                <p className="esi-admin__panel-note">Releasable · Paid YTD</p>
                <p className="esi-admin__panel-title">
                  {formatUsdCents(dash.totals.releasable_cents)} ·{" "}
                  {formatUsdCents(dash.totals.paid_cents_ytd)}
                </p>
              </div>
            </div>
          ) : (
            <p className="esi-admin__panel-note" style={{ marginTop: "1rem" }}>
              Run the head-lead payouts migration and add leads under <strong>Payouts</strong> to
              see live numbers.
            </p>
          )}

          <ul className="esi-admin-finance__ladder" style={{ marginTop: "1.5rem" }}>
            <li>
              <strong>Public</strong>: /beta-leads, /beta, /waitlist
            </li>
            <li>
              <strong>Private</strong>: this hub (payouts, invites, overview, access)
            </li>
            <li>
              <strong>Restricted</strong>: /lead (Head Leads), host calendar, lounge members
            </li>
            <li>
              <Link href="/beta-leads">Open public Head Lead page →</Link>
            </li>
            <li>
              <Link href="/q8n4x2">Company ledger / OPEX (payroll from payouts) →</Link>
            </li>
          </ul>
        </section>
      ) : null}

      {panel === "miniapps" ? (
        <section className="esi-admin__panel" aria-labelledby="bp-miniapps">
          <h2 id="bp-miniapps" className="esi-admin__panel-title">
            Program miniapps
          </h2>
          <p className="esi-admin__panel-note">
            Each tool has a visibility. Restricted apps need a Head Lead roster match, host env,
            or an email grant under Access.
          </p>
          {VIS_ORDER.map((vis) => (
            <div key={vis} style={{ marginTop: "1.5rem" }}>
              <h3 className="esi-admin__panel-title" style={{ fontSize: "1rem" }}>
                {VISIBILITY_COPY[vis].label}
              </h3>
              <p className="esi-admin__panel-note">{VISIBILITY_COPY[vis].detail}</p>
              <ul className="esi-admin-finance__ladder">
                {PROGRAM_MINIAPPS.filter((m) => m.visibility === vis).map((m) => (
                  <li key={m.id}>
                    <strong>{m.title}</strong>
                    <span>
                      {" "}
                      · {m.blurb}{" "}
                      {m.adminPanel ? (
                        <button
                          type="button"
                          className="esi-admin__btn esi-admin__btn--ghost"
                          style={{ marginLeft: "0.35rem" }}
                          onClick={() => goPanel(m.adminPanel!)}
                        >
                          Open
                        </button>
                      ) : (
                        <Link href={m.href} style={{ marginLeft: "0.35rem" }}>
                          Open →
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      {panel === "leads" || panel === "payouts" ? (
        <AdminHeadLeadPayouts adminEmail={adminEmail} />
      ) : null}

      {panel === "invites" ? (
        <AdminBetaRequests adminEmail={adminEmail} embedded />
      ) : null}

      {panel === "legal" ? (
        <>
          <p className="esi-admin__panel-note" style={{ marginBottom: "0.75rem" }}>
            Full Legal console:{" "}
            <Link href="/admin/legal">Admin OS → Legal</Link>
          </p>
          <AdminBetaLegal adminEmail={adminEmail} />
        </>
      ) : null}

      {panel === "calendar" ? (
        isHost ? (
          <>
            <p className="esi-admin__panel-note" style={{ marginBottom: "0.75rem" }}>
              Prefer month / week / day? Open{" "}
              <a href="/admin/ops?section=calendar">Operations → Calendar</a>.
            </p>
            <BetaHostCalendarPanel hostEmail={adminEmail} />
          </>
        ) : (
          <section className="esi-admin__panel">
            <h2 className="esi-admin__panel-title">Host calendar</h2>
            <p className="esi-admin__panel-note">
              Restricted to scheduler hosts. Add <strong>{adminEmail}</strong> to{" "}
              <code>ESI_BETA_SCHEDULER_HOSTS</code>, or use the shared{" "}
              <a href="/admin/ops?section=calendar">Operations → Calendar</a> for all meetings.
            </p>
          </section>
        )
      ) : null}

      {panel === "access" ? (
        <section className="esi-admin__panel" aria-labelledby="bp-access">
          <h2 id="bp-access" className="esi-admin__panel-title">
            Restricted access
          </h2>
          <p className="esi-admin__panel-note">
            Head Leads automatically get <code>/lead</code> when their email is on the Head Lead
            roster. Hosts get calendar via env. Use grants below for extra people on any
            restricted miniapp.
          </p>

          <form onSubmit={addGrant} className="esi-admin-finance__form">
            <label>
              Miniapp
              <select
                value={grantMiniapp}
                onChange={(e) => setGrantMiniapp(e.target.value)}
              >
                {restrictedApps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.id})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Email
              <input
                type="email"
                value={grantEmail}
                onChange={(e) => setGrantEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Note
              <input
                value={grantNote}
                onChange={(e) => setGrantNote(e.target.value)}
                placeholder="Why this person"
              />
            </label>
            <button type="submit" className="esi-admin__btn" disabled={busy}>
              Grant access
            </button>
          </form>

          <ul className="esi-admin-finance__ladder" style={{ marginTop: "1.5rem" }}>
            {!grants.length ? (
              <li>No extra allowlist grants yet.</li>
            ) : (
              grants.map((g) => (
                <li key={g.id}>
                  <strong>{g.email}</strong>
                  <span>
                    {" "}
                    · {g.miniapp_id}
                    {g.note ? ` · ${g.note}` : ""}
                  </span>
                  <button
                    type="button"
                    className="esi-admin__btn esi-admin__btn--ghost"
                    style={{ marginLeft: "0.5rem" }}
                    disabled={busy}
                    onClick={() => void revokeGrant(g.id)}
                  >
                    Revoke
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
