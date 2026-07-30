"use client";

import { useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminContentPublisher } from "@/components/admin/AdminContentPublisher";
import { LandingAnalyticsDashboard } from "@/components/admin/LandingAnalyticsDashboard";
import { getConsole } from "@/lib/admin/consoles";
import type { AdminCapability } from "@/lib/admin/team-access";

type Section = "analytics" | "changelog" | "team_news";

export function AdminLandingConsole({
  adminEmail,
  capabilities,
  initialSection = "analytics",
}: {
  adminEmail: string;
  capabilities: AdminCapability[];
  initialSection?: Section;
}) {
  const [section, setSection] = useState<Section>(initialSection);
  const console = getConsole("landing");

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("section", section);
    window.history.replaceState({}, "", url.toString());
  }, [section]);

  const canAnalytics = capabilities.includes("landing_analytics");
  const canChangelog = capabilities.includes("changelog_publish");
  const canNews = capabilities.includes("team_blog_publish");

  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <div className="esi-admin__range" role="tablist" aria-label="Landing sections">
          {canAnalytics ? (
            <button
              type="button"
              className={`esi-admin__refresh${section === "analytics" ? " is-active" : ""}`}
              onClick={() => setSection("analytics")}
            >
              Analytics
            </button>
          ) : null}
          {canChangelog ? (
            <button
              type="button"
              className={`esi-admin__refresh${section === "changelog" ? " is-active" : ""}`}
              onClick={() => setSection("changelog")}
            >
              Changelog
            </button>
          ) : null}
          {canNews ? (
            <button
              type="button"
              className={`esi-admin__refresh${section === "team_news" ? " is-active" : ""}`}
              onClick={() => setSection("team_news")}
            >
              Team blog
            </button>
          ) : null}
        </div>
      }
    >
      {section === "analytics" && canAnalytics ? (
        <LandingAnalyticsDashboard adminEmail={adminEmail} embedded />
      ) : section === "changelog" && canChangelog ? (
        <AdminContentPublisher kind="changelog" />
      ) : section === "team_news" && canNews ? (
        <AdminContentPublisher kind="team_news" />
      ) : (
        <div className="esi-admin__panel" style={{ padding: "1.25rem" }}>
          <p className="esi-admin__lede">No landing section available for your capabilities.</p>
        </div>
      )}
    </AdminConsoleShell>
  );
}
