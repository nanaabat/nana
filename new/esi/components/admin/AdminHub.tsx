"use client";

import { useState } from "react";
import { LandingAnalyticsDashboard } from "@/components/admin/LandingAnalyticsDashboard";
import { AdminContentPublisher } from "@/components/admin/AdminContentPublisher";
import "@/app/admin-analytics.css";

type AdminTab = "analytics" | "changelog" | "team_news";

const TABS: {
  id: AdminTab;
  label: string;
  blurb: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "analytics",
    label: "Analytics",
    blurb: "How visitors move through the landing page",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <path
          d="M2 12.5V9M6 12.5V5M10 12.5V8M14 12.5V3"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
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
    label: "Team news",
    blurb: "Send notes to Time travel through thoughts",
    icon: (
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden>
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.3" />
        <path d="M8 4.5V8l2.4 1.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export function AdminHub({ adminEmail }: { adminEmail: string }) {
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
          <span className="esi-admin__whoami" title={adminEmail}>
            <span className="esi-admin__whoami-dot" aria-hidden />
            {adminEmail}
          </span>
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
      ) : (
        <AdminContentPublisher kind={tab === "changelog" ? "changelog" : "team_news"} />
      )}
    </div>
  );
}
