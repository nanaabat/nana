"use client";

import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import { dashboardNavActive } from "@/lib/workspace/nav";

/** Mirrors Desk Settings Account group; Overview stays a dashboard entry. */
const GROUPS: FolderNavGroup[] = [
  {
    label: "Dashboard",
    items: [
      {
        href: "/activity",
        label: "Overview",
        hint: "Activity and pulse",
        isActive: (p) => dashboardNavActive(p, "overview"),
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        href: "/account/profile",
        label: "General",
        hint: "Profile and preferences",
        isActive: (p) => dashboardNavActive(p, "settings"),
      },
      {
        href: "/account/plan",
        label: "Plan & usage",
        hint: "Upgrade or manage billing",
        isActive: (p) => dashboardNavActive(p, "plan") || dashboardNavActive(p, "billing"),
      },
      {
        href: "/account/desktop",
        label: "Desktop",
        hint: "Esi desk download",
        isActive: (p) => dashboardNavActive(p, "desktop"),
      },
    ],
  },
];

type DashboardRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
};

/** Settings folder rail (gear opens here). Same Account panes as Desk. */
export function DashboardRail(props: DashboardRailProps) {
  return (
    <FolderRail
      ariaLabel="Settings"
      backHref="/workspace"
      backLabel="Back"
      groups={GROUPS}
      userName={props.userName}
      userEmail={props.userEmail}
      planLabel={props.planLabel}
      appVersion={props.appVersion}
      isAdmin={props.isAdmin}
    />
  );
}
