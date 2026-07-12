"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LandingAnalyticsDashboard } from "@/components/admin/LandingAnalyticsDashboard";
import { AdminContentPublisher } from "@/components/admin/AdminContentPublisher";
import { AdminTeamMembers } from "@/components/admin/AdminTeamMembers";
import { AdminTeamChat } from "@/components/admin/AdminTeamChat";
import { AdminBetaProgramHub } from "@/components/admin/AdminBetaProgramHub";
import { AdminBetaTesters } from "@/components/admin/AdminBetaTesters";
import { AdminPeopleOps } from "@/components/admin/AdminPeopleOps";
import { AdminInHouseCalendar } from "@/components/admin/AdminInHouseCalendar";
import { AdminIssueCare } from "@/components/admin/AdminIssueCare";
import { AdminFinanceSummary } from "@/components/admin/AdminFinanceSummary";
import type { ProgramHubPanelId } from "@/lib/beta/program-miniapps";
import type { AdminCapability } from "@/lib/admin/team-access";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import "@/app/admin-analytics.css";
import "@/app/beta-lounge.css";

type AdminTab =
  | "analytics"
  | "calendar"
  | "people"
  | "beta_testers"
  | "issue_care"
  | "beta_program"
  | "team_chat"
  | "changelog"
  | "team_news"
  | "team";

const TAB_CAPABILITY: Partial<Record<AdminTab, AdminCapability>> = {
  analytics: "landing_analytics",
  people: "people_ops",
  beta_testers: "beta_testers",
  issue_care: "issue_care",
  beta_program: "beta_program",
  changelog: "changelog_publish",
  team_news: "team_blog_publish",
  team: "view_team_roster",
};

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
    id: "calendar",
    label: "Calendar",
    blurb: "In-house month / week / day: intros, sales demos, office hours, todos",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <rect x="2.5" y="3" width="11" height="10.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
        <path d="M2.5 6.5h11M5.5 2.5v2M10.5 2.5v2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "people",
    label: "People",
    blurb: "Employees, contractors (Head Leads), onboarding — who works for Esi",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <circle cx="6" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.2" />
        <path d="M2 13c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="11.5" cy="6" r="1.6" stroke="currentColor" strokeWidth="1.2" />
        <path d="M14.5 12.5c0-1.5-.9-2.6-2.3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "beta_testers",
    label: "Beta testers",
    blurb: "Accepted tester roster, engagement, program windows — who tests Esi",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <circle cx="8" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.2" />
        <path d="M3.5 13c0-2.2 2-3.5 4.5-3.5S12.5 10.8 12.5 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M11.5 3.5l1.2 1.2M13.5 5l-1.2-1.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "issue_care",
    label: "Issue Care",
    blurb: "Bug / UX queue and fix loop — not the tester roster",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path
          d="M8 2.5c-2.8 0-5 2-5 4.6 0 2.2 1.5 4 3.5 5.1L8 13.5l1.5-1.3c2-1.1 3.5-2.9 3.5-5.1C13 4.5 10.8 2.5 8 2.5z"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M8 6v2.5M8 10.2h.01" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "beta_program",
    label: "Beta program",
    blurb: "July Head Leads, miniapps, payouts, invites, calendar, access",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path
          d="M8 2.5l1.8 3.6 4 .6-2.9 2.8.7 4L8 11.5 4.4 13.5l.7-4L2.2 6.7l4-.6L8 2.5z"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "team_chat",
    label: "Team chat",
    blurb: "Internal Slack-style chat for admins not visible to beta engineers",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path d="M2.5 4.5h4v4h-4zM9.5 4.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z" stroke="currentColor" strokeWidth="1.2" />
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

const PANEL_IDS = new Set<ProgramHubPanelId>([
  "overview",
  "miniapps",
  "leads",
  "payouts",
  "invites",
  "legal",
  "calendar",
  "access",
]);

function readQueryTab(): AdminTab | null {
  if (typeof window === "undefined") return null;
  const t = new URLSearchParams(window.location.search).get("tab");
  if (t === "lead_pay" || t === "beta" || t === "host_calendar") return "beta_program";
  if (t === "finance") return null;
  if (t === "calendar") return "calendar";
  if (TABS.some((x) => x.id === t)) return t as AdminTab;
  return null;
}

function readQueryPanel(): ProgramHubPanelId {
  if (typeof window === "undefined") return "overview";
  const p = new URLSearchParams(window.location.search).get("panel");
  if (p && PANEL_IDS.has(p as ProgramHubPanelId)) return p as ProgramHubPanelId;
  const t = new URLSearchParams(window.location.search).get("tab");
  if (t === "lead_pay") return "payouts";
  if (t === "beta") return "invites";
  if (t === "host_calendar") return "calendar";
  return "overview";
}

type AdminHubProps = {
  adminEmail: string;
  isOgAdmin: boolean;
  isHost?: boolean;
  capabilities?: AdminCapability[];
};

export function AdminHub({
  adminEmail,
  isOgAdmin,
  isHost = false,
  capabilities,
}: AdminHubProps) {
  const visibleTabs = useMemo(() => {
    if (!capabilities?.length) return TABS;
    const set = new Set(capabilities);
    return TABS.filter((t) => {
      const need = TAB_CAPABILITY[t.id];
      return !need || set.has(need);
    });
  }, [capabilities]);

  const canSeeFinance = !capabilities?.length || capabilities.includes("company_finance");

  const [tab, setTab] = useState<AdminTab>("analytics");
  const [programPanel, setProgramPanel] = useState<ProgramHubPanelId>("overview");
  const active = visibleTabs.find((t) => t.id === tab) ?? visibleTabs[0] ?? TABS[0];

  useEffect(() => {
    const qTab = readQueryTab();
    if (qTab && visibleTabs.some((t) => t.id === qTab)) {
      setTab(qTab);
    } else if (!visibleTabs.some((t) => t.id === tab) && visibleTabs[0]) {
      setTab(visibleTabs[0].id);
    }
    setProgramPanel(readQueryPanel());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync when capability set changes
  }, [visibleTabs]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (tab === "beta_program") {
      url.searchParams.set("panel", programPanel);
    } else {
      url.searchParams.delete("panel");
    }
    window.history.replaceState({}, "", url.toString());
  }, [tab, programPanel]);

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
            <Link href="/admin/application" className="esi-admin__refresh">
              Applications inbox →
            </Link>
            {canSeeFinance ? (
              <Link href={OPS_LEDGER_PATH} className="esi-admin__refresh">
                Open ledger →
              </Link>
            ) : null}
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </div>

        <nav className="esi-admin__tabs" role="tablist" aria-label="Admin sections">
          {visibleTabs.map((t) => (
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

      {canSeeFinance ? <AdminFinanceSummary adminEmail={adminEmail} /> : null}

      {tab === "analytics" ? (
        <LandingAnalyticsDashboard adminEmail={adminEmail} embedded />
      ) : tab === "calendar" ? (
        <AdminInHouseCalendar adminEmail={adminEmail} />
      ) : tab === "people" ? (
        <AdminPeopleOps adminEmail={adminEmail} />
      ) : tab === "beta_testers" ? (
        <AdminBetaTesters adminEmail={adminEmail} />
      ) : tab === "issue_care" ? (
        <AdminIssueCare adminEmail={adminEmail} />
      ) : tab === "beta_program" ? (
        <AdminBetaProgramHub
          adminEmail={adminEmail}
          isHost={isHost}
          initialPanel={programPanel}
          onPanelChange={setProgramPanel}
        />
      ) : tab === "team_chat" ? (
        <AdminTeamChat adminEmail={adminEmail} />
      ) : tab === "team" ? (
        <AdminTeamMembers adminEmail={adminEmail} isOgAdmin={isOgAdmin} />
      ) : (
        <AdminContentPublisher kind={tab === "changelog" ? "changelog" : "team_news"} />
      )}
    </div>
  );
}
