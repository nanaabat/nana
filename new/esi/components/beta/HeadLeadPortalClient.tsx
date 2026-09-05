"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { HeadLeadLiveStats } from "@/lib/db/head-lead-payouts";
import { formatUsdCents } from "@/lib/db/head-lead-payouts";
import { headLeadCommitment, headLeadSchedule } from "@/lib/beta/head-lead-program";

type LeadMeResponse = {
  lead: {
    id: string;
    display_name: string;
    email: string;
    cohort_id: string;
    payout_policy: string;
    pod_size: number;
    status: string;
    pay_cents_per_recruit?: number;
  };
  stats: HeadLeadLiveStats;
  training: typeof headLeadSchedule.phase1.days;
};

type SentInvite = {
  id: string;
  code: string;
  email: string | null;
  sent_at: string | null;
  redeemed: boolean;
  redeemed_at: string | null;
  revoked: boolean;
};

type InvitesResponse = {
  cohort_id: string;
  available: number;
  redeemed: number;
  revoked: number;
  total: number;
  sent: SentInvite[];
};

type HourLog = {
  id: string;
  work_date: string;
  hours: number;
  note: string | null;
};

type HoursResponse = {
  logs: HourLog[];
  hours_this_month: number;
  pay_per_hour: number;
  earned_cents_this_month: number;
};

export function HeadLeadPortalClient({ email }: { email: string }) {
  const [data, setData] = useState<LeadMeResponse | null>(null);
  const [invites, setInvites] = useState<InvitesResponse | null>(null);
  const [hoursData, setHoursData] = useState<HoursResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [recruitEmail, setRecruitEmail] = useState("");
  const [recruitName, setRecruitName] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [logHours, setLogHours] = useState("");
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logNote, setLogNote] = useState("");
  const [hoursBusy, setHoursBusy] = useState(false);
  const [hoursMsg, setHoursMsg] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    const res = await fetch("/api/lead/invites", { credentials: "include" });
    const json = await res.json();
    if (!res.ok) {
      setInvites(null);
      return;
    }
    setInvites(json as InvitesResponse);
  }, []);

  const loadHours = useCallback(async () => {
    const res = await fetch("/api/lead/hours", { credentials: "include" });
    const json = await res.json();
    if (!res.ok) {
      setHoursData(null);
      return;
    }
    setHoursData(json as HoursResponse);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/lead/me", { credentials: "include" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Access denied");
      setData(json as LeadMeResponse);
      await Promise.all([loadInvites(), loadHours()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load portal");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [loadInvites, loadHours]);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!recruitEmail.trim()) return;
    setInviteBusy(true);
    setInviteMsg(null);
    try {
      const res = await fetch("/api/lead/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "send",
          email: recruitEmail.trim().toLowerCase(),
          name: recruitName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setInviteMsg(json.error ?? json.message ?? "Could not send invite");
        return;
      }
      setInviteMsg(
        json.already
          ? `Re-sent code ${json.code} to ${json.email}`
          : `Sent code ${json.code} to ${json.email}`,
      );
      setRecruitEmail("");
      setRecruitName("");
      await loadInvites();
    } catch {
      setInviteMsg("Network error sending invite");
    } finally {
      setInviteBusy(false);
    }
  }

  async function revokeInvite(inviteId: string, code: string) {
    if (!confirm(`Revoke ${code}? They will not be able to use it at checkout.`)) return;
    setInviteBusy(true);
    setInviteMsg(null);
    try {
      const res = await fetch("/api/lead/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "revoke", invite_id: inviteId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setInviteMsg(json.error ?? json.message ?? "Could not revoke");
        return;
      }
      setInviteMsg(`Revoked ${code}`);
      await loadInvites();
    } catch {
      setInviteMsg("Network error revoking");
    } finally {
      setInviteBusy(false);
    }
  }

  async function submitHours(e: React.FormEvent) {
    e.preventDefault();
    const hours = Number(logHours);
    if (!Number.isFinite(hours) || hours <= 0) return;
    setHoursBusy(true);
    setHoursMsg(null);
    try {
      const res = await fetch("/api/lead/hours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          hours,
          work_date: logDate || undefined,
          note: logNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setHoursMsg(json.error ?? json.message ?? "Could not log hours");
        return;
      }
      setHoursMsg(
        `Logged ${hours} h · this month ${json.hours_this_month} h → ${formatUsdCents(json.earned_cents_this_month ?? 0)}`,
      );
      setLogHours("");
      setLogNote("");
      await Promise.all([loadHours(), load()]);
    } catch {
      setHoursMsg("Network error logging hours");
    } finally {
      setHoursBusy(false);
    }
  }

  if (loading) {
    return <p className="esi-admin__panel-note">Loading your Head Lead portal…</p>;
  }

  if (error || !data) {
    return (
      <section className="esi-admin__panel">
        <h1 className="esi-admin__panel-title">Head Lead portal</h1>
        <p className="esi-admin__panel-note" role="alert">
          {error ?? "No access"}
        </p>
        <p className="esi-admin__panel-note">
          Signed in as <strong>{email}</strong>. This page is restricted to contracted Head
          Leads (or an allowlisted email). Apply at{" "}
          <Link href="/beta-leads">/beta-leads</Link> or ask an admin to add your email.
        </p>
      </section>
    );
  }

  const { lead, stats } = data;
  const c = headLeadCommitment;
  const rateCents = lead.pay_cents_per_recruit ?? Math.round(c.payPerRecruit * 100);
  const earned = stats.monthly_owed_cents;

  return (
    <div className="esi-admin-finance">
      <section className="esi-admin__panel">
        <p className="esi-admin__eyebrow">Restricted · Head Lead</p>
        <h1 className="esi-admin__panel-title">Hi, {lead.display_name}</h1>
        <p className="esi-admin__panel-note">
          Cohort <code>{lead.cohort_id}</code> ·{" "}
          {lead.payout_policy === "as_you_go" ? "Paid as you go" : "Paid when pod is complete"} ·{" "}
          {lead.status}
        </p>

        <div className="esi-admin-finance__seed-grid" style={{ marginTop: "1.25rem" }}>
          <div>
            <p className="esi-admin__panel-note">Testers you manage</p>
            <p className="esi-admin__panel-title">
              {stats.active_recruits} / {lead.pod_size}
            </p>
          </div>
          <div>
            <p className="esi-admin__panel-note">Agreed rate / tester</p>
            <p className="esi-admin__panel-title">{formatUsdCents(rateCents)}</p>
          </div>
          <div>
            <p className="esi-admin__panel-note">Earned / mo</p>
            <p className="esi-admin__panel-title">{formatUsdCents(earned)}</p>
          </div>
          <div>
            <p className="esi-admin__panel-note">Example · 10 testers</p>
            <p className="esi-admin__panel-title">{formatUsdCents(rateCents * 10)}</p>
          </div>
        </div>
        <p className="esi-admin__panel-note" style={{ marginTop: "1rem" }}>
          Pay = your agreed rate × testers you recruit and manage this month. Manage fewer → earn
          less. Rate was set when you signed the payment agreement.
        </p>
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Log hours (optional)</h2>
        <p className="esi-admin__panel-note">
          Time log for your records. Pay is based on managed testers, not hours.
        </p>
        <form onSubmit={(e) => void submitHours(e)} className="esi-admin-finance__seed-grid">
          <label className="esi-careers-field">
            <span className="esi-careers-field__label">Hours *</span>
            <input
              className="esi-careers-field__input"
              type="number"
              min={0.25}
              max={24}
              step={0.25}
              value={logHours}
              onChange={(e) => setLogHours(e.target.value)}
              required
            />
          </label>
          <label className="esi-careers-field">
            <span className="esi-careers-field__label">Date</span>
            <input
              className="esi-careers-field__input"
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
            />
          </label>
          <label className="esi-careers-field">
            <span className="esi-careers-field__label">Note (optional)</span>
            <input
              className="esi-careers-field__input"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              maxLength={500}
              placeholder="Office hours, onboarding…"
            />
          </label>
          <div>
            <button type="submit" className="esi-admin__refresh" disabled={hoursBusy}>
              {hoursBusy ? "Saving…" : "Log hours"}
            </button>
          </div>
        </form>
        {hoursMsg ? (
          <p className="esi-admin__panel-note" role="status" style={{ marginTop: "0.75rem" }}>
            {hoursMsg}
          </p>
        ) : null}
        {hoursData?.logs?.length ? (
          <ul className="esi-admin-finance__ladder" style={{ marginTop: "1rem" }}>
            {hoursData.logs.slice(0, 12).map((row) => (
              <li key={row.id}>
                <strong>{row.work_date}</strong> · {row.hours} h
                {row.note ? `: ${row.note}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="esi-admin__panel-note" style={{ marginTop: "0.75rem" }}>
            No hours logged yet.
          </p>
        )}
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Send an invite</h2>
        <p className="esi-admin__panel-note">
          When someone is ready to join, enter their email. We email them one invite code +
          checkout link. You do not get a bulk list.
          {invites ? (
            <>
              {" "}
              Pool left: <strong>{invites.available}</strong> / {invites.total}.
            </>
          ) : null}
        </p>
        <form onSubmit={(e) => void sendInvite(e)} className="esi-admin-finance__seed-grid">
          <label className="esi-careers-field">
            <span className="esi-careers-field__label">Recruit email *</span>
            <input
              className="esi-careers-field__input"
              type="email"
              value={recruitEmail}
              onChange={(e) => setRecruitEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>
          <label className="esi-careers-field">
            <span className="esi-careers-field__label">Name (optional)</span>
            <input
              className="esi-careers-field__input"
              value={recruitName}
              onChange={(e) => setRecruitName(e.target.value)}
              autoComplete="name"
            />
          </label>
          <div>
            <button type="submit" className="esi-admin__refresh" disabled={inviteBusy}>
              {inviteBusy ? "Sending…" : "Email invite code"}
            </button>
          </div>
        </form>
        {inviteMsg ? (
          <p className="esi-admin__panel-note" role="status" style={{ marginTop: "0.75rem" }}>
            {inviteMsg}
          </p>
        ) : null}
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Codes you sent</h2>
        <p className="esi-admin__panel-note">
          Retrieve what you already emailed (for testing / follow-up). Revoke unused ones if
          needed.
        </p>
        {!invites?.sent.length ? (
          <p className="esi-admin__panel-note">No invites sent yet.</p>
        ) : (
          <ul className="esi-admin-finance__ladder">
            {invites.sent.map((row) => (
              <li key={row.id}>
                <strong>
                  <code>{row.code}</code>
                </strong>{" "}
                → {row.email ?? "-"}
                {row.redeemed ? " · redeemed" : row.revoked ? " · revoked" : " · pending checkout"}
                {!row.redeemed && !row.revoked ? (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={inviteBusy}
                      onClick={() => void revokeInvite(row.id, row.code)}
                    >
                      Revoke
                    </button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Hours you committed to</h2>
        <ul className="esi-admin-finance__ladder">
          <li>
            <strong>{c.hours.trainingWeek.label}</strong>: {c.hours.trainingWeek.range} (
            {c.hours.trainingWeek.total})
          </li>
          <li>
            <strong>{c.hours.ongoing.label}</strong>: {c.hours.ongoing.range} (
            {c.hours.ongoing.total})
          </li>
        </ul>
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Training week</h2>
        <ul className="esi-admin-finance__ladder">
          {headLeadSchedule.phase1.days.map((d) => (
            <li key={d.day}>
              <strong>
                {d.day} · {d.hours}
              </strong>
              <ul>
                {d.agenda.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Links</h2>
        <ul className="esi-admin-finance__ladder">
          <li>
            <Link href="/beta">Paid beta page →</Link>
          </li>
          <li>
            <Link href="/waitlist">Waitlist →</Link>
          </li>
          <li>
            <Link href="/explore/line?surface=inbox&folder=lounge">Lounge Line →</Link>
          </li>
          <li>
            <Link href="/legal/usage-limits">Account limits to tell members →</Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
