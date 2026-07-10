"use client";

import Link from "next/link";
import { useState } from "react";
import { LandingAnalyticsDashboard } from "@/components/admin/LandingAnalyticsDashboard";
import { AdminContentPublisher } from "@/components/admin/AdminContentPublisher";
import { AdminBetaRequests } from "@/components/admin/AdminBetaRequests";
import { AdminTeamMembers } from "@/components/admin/AdminTeamMembers";
import { AdminTeamChat } from "@/components/admin/AdminTeamChat";
import { BetaHostCalendarPanel } from "@/components/beta/BetaHostCalendarPanel";
import "@/app/admin-analytics.css";
import "@/app/beta-lounge.css";

type AdminTab = "analytics" | "team_chat" | "beta" | "host_calendar" | "changelog" | "team_news" | "team";

const TABS: {
  id: AdminTab;
  label: string;
  blurb: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "analytics",
    label: "Analytics",
    blurb: "Landing, pricing, dashboard, and every feature surface",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path d="M2 12.5V9M6 12.5V5M10 12.5V8M14 12.5V3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "team_chat",
    label: "Team chat",
    blurb: "Internal Slack-style chat for admins — not visible to beta engineers",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path d="M2.5 4.5h4v4h-4zM9.5 4.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: "beta",
    label: "Beta invites",
    blurb: "Accept applicants and email invite codes",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path d="M2.5 4.5h11v8h-11z" stroke="currentColor" strokeWidth="1.3" />
        <path d="M2.5 7h11M5.5 4.5V3M10.5 4.5V3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "host_calendar",
    label: "Host calendar",
    blurb: "Upcoming intro & office sessions with prep to-dos — sync to Google or Outlook",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <rect x="2" y="3" width="12" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.2" />
        <path d="M2 6h12M5 1.5V4M11 1.5V4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "changelog",
    label: "Changelog",
    blurb: "Publish features to the landing changelog",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <rect x="2.5" y="2" width="11" height="12" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
        <path d="M5 5.5h6M5 8h6M5 10.5h3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "team_news",
    label: "Team blog",
    blurb: "Notes for Time travel through thoughts on the landing page",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.3" />
        <path d="M8 4.5V8l2.4 1.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: "team",
    label: "Team access",
    blurb: "Who has admin access, what they can do, and security before/during/after adding",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <circle cx="6" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="11" cy="6.5" r="1.8" stroke="currentColor" strokeWidth="1.2" />
        <path d="M2 13c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5M9.5 13c0-1.6 1-2.6 2.5-2.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    ),
  },
];

type AdminHubProps = {
  adminEmail: string;
  isOgAdmin: boolean;
  isHost?: boolean;
};

export function AdminHub({ adminEmail, isOgAdmin, isHost = false }: AdminHubProps) {
  const [tab, setTab] = useState<AdminTab>("analytics");
  const active = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className="esi-admin">
      <header className="esi-admin__hero">
        <div className="esi-admin__hero-row">
          <div>
            <p className="esi-admin__eyebrow">Team · Internal console</p>
            <h1 className="esi-admin__title">{active.label}</h1>
            <p className="esi-admin__lede">{active.blurb}</p>
          </div>
          <div className="esi-admin__hero-actions">
            <Link href="/finance" className="esi-admin__refresh">
              Open Finance →
            </Link>
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </div>

        <nav className="esi-admin__tabs" role="tablist" aria-label="Admin sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`esi-admin__tab${tab === t.id ? " is-active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              <span className="esi-admin__tab-icon">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "analytics" ? (
        <LandingAnalyticsDashboard adminEmail={adminEmail} embedded />
      ) : tab === "team_chat" ? (
        <AdminTeamChat adminEmail={adminEmail} />
      ) : tab === "beta" ? (
        <AdminBetaRequests adminEmail={adminEmail} embedded />
      ) : tab === "host_calendar" ? (
        isHost ? (
          <BetaHostCalendarPanel hostEmail={adminEmail} />
        ) : (
          <p className="esi-admin__panel-note">
            Add your email to <code>ESI_BETA_SCHEDULER_HOSTS</code> to see host prep calendar and ICS sync.
          </p>
        )
      ) : tab === "team" ? (
        <AdminTeamMembers adminEmail={adminEmail} isOgAdmin={isOgAdmin} />
      ) : (
        <AdminContentPublisher kind={tab === "changelog" ? "changelog" : "team_news"} />
      )}
    </div>
  );
}
