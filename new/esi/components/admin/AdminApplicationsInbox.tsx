"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BETA_REJECTION_REASONS,
  type BetaRejectionReasonId,
} from "@/lib/beta/future-pipeline";
import { cadLaneLabel, type CadApplicationLane } from "@/lib/beta/cad-application-lane";
import type { AdminApplicationEmail } from "@/lib/db/admin-applications";
import "@/app/admin-analytics.css";
import "@/app/admin-application.css";

type Props = {
  adminEmail: string;
};

type Filter =
  | "all"
  | "pending"
  | "beta_code"
  | "head_lead"
  | "rhino"
  | "illustrator"
  | "revit"
  | "other_tools";

function formatListTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function filterFromLaneParam(raw: string | null): Filter | null {
  if (!raw) return null;
  const lane = raw.trim().toLowerCase();
  if (lane === "rhino" || lane === "illustrator" || lane === "revit") return lane;
  if (lane === "other" || lane === "other_tools") return "other_tools";
  return null;
}

export function AdminApplicationsInbox({ adminEmail }: Props) {
  const searchParams = useSearchParams();
  const laneFromUrl = filterFromLaneParam(searchParams.get("lane"));
  const [items, setItems] = useState<AdminApplicationEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(laneFromUrl ?? "pending");
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState<BetaRejectionReasonId | "">("");
  const [rejectNotes, setRejectNotes] = useState("");

  useEffect(() => {
    if (laneFromUrl) setFilter(laneFromUrl);
  }, [laneFromUrl]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/applications", { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not load applications");
        return;
      }
      const next = (data.applications as AdminApplicationEmail[]) ?? [];
      setItems(next);
      setSelectedKey((prev) => {
        if (prev && next.some((i) => i.key === prev)) return prev;
        return next[0]?.key ?? null;
      });
    } catch {
      setError("Network error loading applications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === "all") return true;
      if (filter === "beta_code") return item.kind === "beta_code";
      if (filter === "head_lead") return item.kind === "head_lead" || item.kind === "warm_join";
      if (filter === "rhino") return item.cadLane === "rhino";
      if (filter === "illustrator") return item.cadLane === "illustrator";
      if (filter === "revit") return item.cadLane === "revit";
      if (filter === "other_tools") return item.kind === "beta_code" && item.cadLane === "other";
      return item.status === "pending" || item.status === "committed";
    });
  }, [filter, items]);

  const selected = useMemo(
    () => filtered.find((i) => i.key === selectedKey) ?? filtered[0] ?? null,
    [filtered, selectedKey],
  );

  async function acceptSelected() {
    if (!selected?.betaRequestId) return;
    if (!confirm("Accept and email a beta invite code?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not accept application");
        return;
      }
      await load();
    } catch {
      setError("Network error accepting application");
    } finally {
      setBusy(false);
    }
  }

  async function resendOnboarding() {
    if (!selected?.betaRequestId) return;
    if (!confirm(`Resend thank-you + Zoom emails to ${selected.fromEmail}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resend_onboarding",
          name: selected.fromName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not resend applicant emails");
        return;
      }
      const parts = [
        data.received_email_sent ? "thank-you sent" : "thank-you failed",
        data.zoom_invite_sent ? "Zoom invite sent" : "Zoom invite failed/skipped",
      ];
      alert(`Emails to ${data.to}: ${parts.join("; ")}`);
    } catch {
      setError("Network error resending emails");
    } finally {
      setBusy(false);
    }
  }

  async function resendInvite() {
    if (!selected?.betaRequestId) return;
    if (!confirm(`Resend beta invite code + agreement to ${selected.fromEmail}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend_invite" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not resend invite");
        return;
      }
      alert(`Invite resent: ${data.invite_code}\n${data.checkout_url ?? ""}`);
      await load();
    } catch {
      setError("Network error resending invite");
    } finally {
      setBusy(false);
    }
  }

  async function rejectSelected() {
    if (!selected?.betaRequestId || !rejectReason) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${selected.betaRequestId}`, {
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
        setError(data.error ?? "Could not reject application");
        return;
      }
      setRejectOpen(false);
      setRejectReason("");
      setRejectNotes("");
      await load();
    } catch {
      setError("Network error rejecting application");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-admin">
      <div className="esi-admin-mail">
        <header className="esi-admin-mail__header">
          <div>
            <p className="esi-admin__eyebrow">Inbox · Applications</p>
            <h1 className="esi-admin__title">Applications</h1>
            <p className="esi-admin__lede">
              Beta code requests and Head Lead applications. CAD lane filters show who works in
              Rhino, Illustrator, Revit, or other tools. Approvals email invite codes via Resend.
            </p>
          </div>
          <div className="esi-admin-mail__header-actions">
            <button type="button" className="esi-admin__refresh" onClick={() => void load()}>
              Refresh
            </button>
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </header>

        <div className="esi-admin-mail__filters" role="tablist" aria-label="Filter applications">
          {(
            [
              ["pending", "Unread / pending"],
              ["all", "All"],
              ["rhino", "Rhino"],
              ["illustrator", "Illustrator"],
              ["revit", "Revit"],
              ["other_tools", "Other tools"],
              ["beta_code", "Beta codes"],
              ["head_lead", "Head Leads"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={`esi-admin-mail__filter${filter === id ? " is-active" : ""}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {error ? (
          <p className="esi-admin__error" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="esi-admin__lede">Loading applications…</p>
        ) : (
          <div className="esi-admin-mail__layout">
            <ul className="esi-admin-mail__list" aria-label="Application emails">
              {!filtered.length ? (
                <li className="esi-admin-mail__empty">No applications in this view.</li>
              ) : (
                filtered.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={`esi-admin-mail__row${
                        selected?.key === item.key ? " is-selected" : ""
                      }${item.status === "pending" ? " is-unread" : ""}`}
                      onClick={() => setSelectedKey(item.key)}
                    >
                      <span className="esi-admin-mail__from">{item.fromName}</span>
                      <span className="esi-admin-mail__subject">{item.subject}</span>
                      <span className="esi-admin-mail__preview">{item.preview}</span>
                      <span className="esi-admin-mail__time">{formatListTime(item.createdAt)}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>

            <article className="esi-admin-mail__reader" aria-live="polite">
              {!selected ? (
                <p className="esi-admin__lede">Select an application to read it.</p>
              ) : (
                <>
                  <header className="esi-admin-mail__reader-head">
                    <h2 className="esi-admin-mail__reader-subject">{selected.subject}</h2>
                    <p className="esi-admin-mail__reader-meta">
                      From{" "}
                      <a href={`mailto:${selected.fromEmail}`}>{selected.fromEmail}</a>
                      {" · "}
                      {formatListTime(selected.createdAt)}
                      {" · "}
                      <span className="esi-admin-mail__status">{selected.status}</span>
                      {selected.cadLane ? (
                        <>
                          {" · "}
                          <span className="esi-admin-mail__status">
                            {cadLaneLabel(selected.cadLane as CadApplicationLane)}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </header>
                  <div
                    className="esi-admin-mail__body"
                    dangerouslySetInnerHTML={{ __html: selected.bodyHtml }}
                  />
                  {selected.kind === "beta_code" ? (
                    <div className="esi-admin-mail__actions">
                      {selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void resendOnboarding()}
                        >
                          {busy ? "Sending…" : "Resend thank-you + Zoom"}
                        </button>
                      ) : null}
                      {selected.status === "accepted" && selected.betaRequestId ? (
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => void resendInvite()}
                        >
                          {busy ? "Sending…" : "Resend invite code"}
                        </button>
                      ) : null}
                      {selected.status === "pending" && selected.betaRequestId ? (
                        <>
                          <button
                            type="button"
                            className="esi-careers-hero-grid__cta"
                            disabled={busy}
                            onClick={() => void acceptSelected()}
                          >
                            {busy ? "Sending…" : "Approve & email beta code"}
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => setRejectOpen((v) => !v)}
                          >
                            Decline
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  {rejectOpen && selected.kind === "beta_code" && selected.betaRequestId ? (
                    <div className="esi-admin-mail__reject">
                      <label className="esi-careers-field">
                        <span className="esi-careers-field__label">Reason</span>
                        <select
                          className="esi-careers-field__input"
                          value={rejectReason}
                          onChange={(e) =>
                            setRejectReason(e.target.value as BetaRejectionReasonId | "")
                          }
                        >
                          <option value="">Pick a reason</option>
                          {BETA_REJECTION_REASONS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="esi-careers-field">
                        <span className="esi-careers-field__label">Notes (optional)</span>
                        <textarea
                          className="esi-careers-field__input esi-careers-field__textarea"
                          rows={3}
                          value={rejectNotes}
                          onChange={(e) => setRejectNotes(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="esi-careers-submit"
                        disabled={busy || !rejectReason}
                        onClick={() => void rejectSelected()}
                      >
                        Send decline email
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
