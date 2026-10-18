"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  labelForCadId,
  labelForVersioningId,
} from "@/lib/beta/design-tools";
import {
  BETA_REJECTION_REASONS,
  getRejectionReason,
  type BetaRejectionReasonId,
} from "@/lib/beta/future-pipeline";
import { AdminPlanInviteSend } from "@/components/admin/AdminPlanInviteSend";
import { AdminTeamPremiumPack5 } from "@/components/admin/AdminTeamPremiumPack5";
import "@/app/admin-analytics.css";

type BetaRequest = {
  id: string;
  email: string;
  status: "pending" | "accepted" | "rejected";
  invite_code?: string | null;
  email_sent_at?: string | null;
  intro_call_booked_at?: string | null;
  intro_host_email?: string | null;
  phone?: string | null;
  cad_softwares?: string[];
  versioning_tools?: string[];
  tools_other?: string | null;
  rejection_reason?: string | null;
  future_category?: string | null;
  rejection_email_sent_at?: string | null;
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

type Filter = "all" | "pending" | "accepted" | "future";

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString();
}

function formatList(ids: string[] | undefined, labelFn: (id: string) => string) {
  if (!ids?.length) return "-";
  return ids.map(labelFn).join(", ");
}

export function AdminBetaRequests({ adminEmail, embedded = false }: Props) {
  const [requests, setRequests] = useState<BetaRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<BetaRejectionReasonId | "">("");
  const [rejectNotes, setRejectNotes] = useState("");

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

  const filtered = useMemo(() => {
    if (filter === "all") return requests;
    if (filter === "pending") return requests.filter((r) => r.status === "pending");
    if (filter === "accepted") return requests.filter((r) => r.status === "accepted");
    return requests.filter((r) => r.status === "rejected" && Boolean(r.future_category));
  }, [filter, requests]);

  const futureCount = useMemo(
    () => requests.filter((r) => r.status === "rejected" && r.future_category).length,
    [requests],
  );

  async function actAccept(id: string) {
    if (!confirm("Accept and email a beta invite code to this applicant?")) {
      return;
    }
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not accept request");
        return;
      }
      await load();
    } catch {
      setError("Network error during accept");
    } finally {
      setBusyId(null);
    }
  }

  async function actResendInvite(id: string) {
    if (!confirm("Resend the reserved invite code + agreement email?")) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend_invite" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not resend invite");
        return;
      }
      await load();
    } catch {
      setError("Network error resending invite");
    } finally {
      setBusyId(null);
    }
  }

  async function actReject() {
    if (!rejectId || !rejectReason) {
      setError("Pick a reason why they are not a fit right now");
      return;
    }
    setBusyId(rejectId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${rejectId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          rejectionReason: rejectReason,
          notes: rejectNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not reject request");
        return;
      }
      setRejectId(null);
      setRejectReason("");
      setRejectNotes("");
      setFilter("future");
      await load();
    } catch {
      setError("Network error during reject");
    } finally {
      setBusyId(null);
    }
  }

  const rejectTarget = requests.find((r) => r.id === rejectId) ?? null;

  return (
    <div className={embedded ? "esi-admin-embedded" : "esi-admin"}>
      {embedded ? null : (
        <header className="esi-admin__hero">
          <div className="esi-admin__hero-row">
            <div>
              <p className="esi-admin__eyebrow">Team · Internal console</p>
              <h1 className="esi-admin__title">Beta invites</h1>
              <p className="esi-admin__lede">
                Accept applicants and email an invite code. Reject with a reason to thank them and
                add them to a future options category.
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
            <p className="esi-admin-stat__label">Future options</p>
            <p className="esi-admin-stat__value">{futureCount}</p>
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

      <AdminPlanInviteSend adminEmail={adminEmail} />

      <AdminTeamPremiumPack5 adminEmail={adminEmail} />

      <div className="esi-admin__controls">
        <div className="esi-admin-beta-filters" role="tablist" aria-label="Filter applications">
          {(
            [
              ["pending", "Pending"],
              ["accepted", "Accepted"],
              ["future", "Future options"],
              ["all", "All"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={`esi-admin-beta-filter${filter === id ? " is-active" : ""}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="esi-admin__refresh" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error ? <p className="esi-admin__error">{error}</p> : null}

      {rejectTarget ? (
        <div className="esi-admin-beta-reject" role="dialog" aria-labelledby="beta-reject-title">
          <h2 id="beta-reject-title" className="esi-admin__panel-title">
            Decline {rejectTarget.email}
          </h2>
          <p className="esi-admin-beta-reject__lede">
            We will email a thank-you note and add them to a future options category based on your
            reason.
          </p>
          <label className="esi-admin-beta-reject__field">
            <span>Why are they not a fit right now?</span>
            <select
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value as BetaRejectionReasonId | "")}
            >
              <option value="">Select a reason</option>
              {BETA_REJECTION_REASONS.map((reason) => (
                <option key={reason.id} value={reason.id}>
                  {reason.label} → {reason.futureLabel}
                </option>
              ))}
            </select>
          </label>
          <label className="esi-admin-beta-reject__field">
            <span>Internal notes (optional)</span>
            <textarea
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              rows={3}
              placeholder="Anything the team should remember later"
            />
          </label>
          <div className="esi-admin-beta-reject__actions">
            <button
              type="button"
              className="esi-admin-beta-btn is-reject"
              disabled={busyId === rejectTarget.id || !rejectReason || !stats?.email_configured}
              onClick={() => void actReject()}
            >
              {busyId === rejectTarget.id ? "Sending…" : "Decline, email & add to future"}
            </button>
            <button
              type="button"
              className="esi-admin-beta-btn"
              disabled={busyId === rejectTarget.id}
              onClick={() => {
                setRejectId(null);
                setRejectReason("");
                setRejectNotes("");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <div className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">
          {filter === "future" ? "Future options" : "Applications"}
        </h2>
        {loading && !requests.length ? (
          <p className="esi-admin__empty">Loading…</p>
        ) : !filtered.length ? (
          <p className="esi-admin__empty">No applications in this view.</p>
        ) : (
          <table className="esi-admin-beta-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Status</th>
                <th>CAD / tools</th>
                <th>Versioning</th>
                <th>Code / future</th>
                <th>Intro call</th>
                <th>Requested</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const future = getRejectionReason(row.rejection_reason);
                return (
                  <tr key={row.id}>
                    <td>
                      <div>{row.email}</div>
                      {row.phone ? <div className="esi-admin-beta-sub">{row.phone}</div> : null}
                      {row.tools_other ? (
                        <div className="esi-admin-beta-sub">{row.tools_other}</div>
                      ) : null}
                    </td>
                    <td>
                      <span className={`esi-admin-beta-status is-${row.status}`}>{row.status}</span>
                    </td>
                    <td className="esi-admin-beta-tools">
                      {formatList(row.cad_softwares, labelForCadId)}
                    </td>
                    <td className="esi-admin-beta-tools">
                      {formatList(row.versioning_tools, labelForVersioningId)}
                    </td>
                    <td>
                      {row.status === "accepted" ? (
                        <code>{row.invite_code ?? "-"}</code>
                      ) : row.status === "rejected" ? (
                        <span>{future?.futureLabel ?? row.future_category ?? "Future"}</span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>{formatWhen(row.intro_call_booked_at)}</td>
                    <td>{formatWhen(row.created_at)}</td>
                    <td className="esi-admin-beta-actions">
                      {row.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            className="esi-admin-beta-btn is-accept"
                            disabled={busyId === row.id || !stats?.email_configured}
                            onClick={() => void actAccept(row.id)}
                          >
                            Accept &amp; email
                          </button>
                          <button
                            type="button"
                            className="esi-admin-beta-btn is-reject"
                            disabled={busyId === row.id}
                            onClick={() => {
                              setRejectId(row.id);
                              setRejectReason("");
                              setRejectNotes("");
                            }}
                          >
                            Decline…
                          </button>
                        </>
                      ) : null}
                      {row.status === "accepted" ? (
                        <button
                          type="button"
                          className="esi-admin-beta-btn is-accept"
                          disabled={busyId === row.id || !stats?.email_configured}
                          onClick={() => void actResendInvite(row.id)}
                        >
                          Resend invite
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
