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
  };
  stats: HeadLeadLiveStats;
  training: typeof headLeadSchedule.phase1.days;
};

export function HeadLeadPortalClient({ email }: { email: string }) {
  const [data, setData] = useState<LeadMeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/lead/me", { credentials: "include" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? json.message ?? "Access denied");
      setData(json as LeadMeResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load portal");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
            <p className="esi-admin__panel-note">Active recruits</p>
            <p className="esi-admin__panel-title">
              {stats.active_recruits} / {lead.pod_size}
            </p>
          </div>
          <div>
            <p className="esi-admin__panel-note">Your share / mo</p>
            <p className="esi-admin__panel-title">
              {formatUsdCents(stats.monthly_owed_cents)}
            </p>
          </div>
          <div>
            <p className="esi-admin__panel-note">Per recruit</p>
            <p className="esi-admin__panel-title">${c.payPerRecruit.toFixed(2)}</p>
          </div>
          <div>
            <p className="esi-admin__panel-note">Pod progress</p>
            <p className="esi-admin__panel-title">{stats.pod_progress_pct}%</p>
          </div>
        </div>
      </section>

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Hours you committed to</h2>
        <ul className="esi-admin-finance__ladder">
          <li>
            <strong>{c.hours.trainingWeek.label}</strong> — {c.hours.trainingWeek.range} (
            {c.hours.trainingWeek.total})
          </li>
          <li>
            <strong>{c.hours.recruitSprint.label}</strong> — {c.hours.recruitSprint.range} (
            {c.hours.recruitSprint.total})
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
            <Link href="/beta">Send someone to paid beta →</Link>
          </li>
          <li>
            <Link href="/waitlist">Waitlist (they share for rank) →</Link>
          </li>
          <li>
            <Link href="/beta-lounge">Beta lounge →</Link>
          </li>
          <li>
            <Link href="/legal/usage-limits">Account limits to tell members →</Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
