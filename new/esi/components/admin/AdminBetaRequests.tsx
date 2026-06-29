"use client";

import { useCallback, useEffect, useState } from "react";
import "@/app/admin-analytics.css";

type BetaRequest = {
  id: string;
  email: string;
  status: "pending" | "accepted" | "rejected";
  invite_code?: string | null;
  email_sent_at?: string | null;
  intro_call_booked_at?: string | null;
  intro_host_email?: string | null;
  created_at: string;
};

type Stats = {
  pending: number;
  accepted: number;
  rejected: number;
  available_codes: number;
  email_configured: boolean;
  cohort: string | null;
};

type Props = {
  adminEmail: string;
  embedded?: boolean;
};

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

export function AdminBetaRequests({ adminEmail, embedded = false }: Props) {
  const [requests, setRequests] = useState<BetaRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/beta-requests");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not load beta requests");
        return;
      }
      setRequests(data.requests ?? []);
      setStats(data.stats ?? null);
    } catch {
      setError("Network error loading beta requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, action: "accept" | "reject") {
    if (action === "accept" && !confirm("Accept and email a beta invite code to this applicant?")) {
      return;
    }
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `Could not ${action} request`);
        return;
      }
      await load();
    } catch {
      setError(`Network error during ${action}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={embedded ? "esi-admin-embedded" : "esi-admin"}>
      {embedded ? null : (
        <header className="esi-admin__hero">
          <div className="esi-admin__hero-row">
            <div>
              <p className="esi-admin__eyebrow">Team · Internal console</p>
              <h1 className="esi-admin__title">Beta invites</h1>
              <p className="esi-admin__lede">
                Accept applicants — Esi emails them a single-use invite code from your pool.
              </p>
            </div>
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </header>
      )}

      {stats ? (
        <div className="esi-admin__stats">
          <div className="esi-admin-stat">
            <p className="esi-admin-stat__label">Pending</p>
            <p className="esi-admin-stat__value">{stats.pending}</p>
          </div>
          <div className="esi-admin-stat">
            <p className="esi-admin-stat__label">Accepted</p>
            <p className="esi-admin-stat__value">{stats.accepted}</p>
          </div>
          <div className="esi-admin-stat">
            <p className="esi-admin-stat__label">Codes left</p>
            <p className="esi-admin-stat__value">{stats.available_codes}</p>
            {stats.cohort ? (
              <p className="esi-admin-stat__hint">cohort: {stats.cohort}</p>
            ) : null}
          </div>
          <div className="esi-admin-stat">
            <p className="esi-admin-stat__label">Email</p>
            <p className="esi-admin-stat__value">{stats.email_configured ? "Ready" : "Off"}</p>
            {!stats.email_configured ? (
              <p className="esi-admin-stat__hint">Set ESI_RESEND_API_KEY + ESI_EMAIL_FROM</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="esi-admin__controls">
        <button type="button" className="esi-admin__refresh" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error ? <p className="esi-admin__error">{error}</p> : null}

      <div className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Applications</h2>
        {loading && !requests.length ? (
          <p className="esi-admin__empty">Loading…</p>
        ) : !requests.length ? (
          <p className="esi-admin__empty">No beta applications yet.</p>
        ) : (
          <table className="esi-admin-beta-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Status</th>
                <th>Code</th>
                <th>Intro call</th>
                <th>Host</th>
                <th>Requested</th>
                <th>Emailed</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {requests.map((row) => (
                <tr key={row.id}>
                  <td>{row.email}</td>
                  <td>
                    <span className={`esi-admin-beta-status is-${row.status}`}>{row.status}</span>
                  </td>
                  <td>
                    <code>{row.invite_code ?? "—"}</code>
                  </td>
                  <td>{formatWhen(row.intro_call_booked_at)}</td>
                  <td>{row.intro_host_email ?? "—"}</td>
                  <td>{formatWhen(row.created_at)}</td>
                  <td>{formatWhen(row.email_sent_at)}</td>
                  <td className="esi-admin-beta-actions">
                    {row.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          className="esi-admin-beta-btn is-accept"
                          disabled={busyId === row.id || !stats?.email_configured}
                          onClick={() => void act(row.id, "accept")}
                        >
                          Accept &amp; email
                        </button>
                        <button
                          type="button"
                          className="esi-admin-beta-btn is-reject"
                          disabled={busyId === row.id}
                          onClick={() => void act(row.id, "reject")}
                        >
                          Reject
                        </button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
