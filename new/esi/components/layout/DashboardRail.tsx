"use client";

import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import { dashboardNavActive } from "@/lib/workspace/nav";

const GROUPS: FolderNavGroup[] = [
  {
    items: [
      {
        href: "/activity",
        label: "Overview",
        hint: "Activity and pulse",
        isActive: (p) => dashboardNavActive(p, "overview"),
      },
      {
        href: "/account/profile",
        label: "General",
        hint: "Profile and preferences",
        isActive: (p) => dashboardNavActive(p, "settings"),
      },
    ],
  },
  {
    items: [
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

/** Settings-style account folder (gear opens here). */
export function DashboardRail(props: DashboardRailProps) {
  return (
    <FolderRail
      ariaLabel="Settings"
      backFallbackHref="/workspace"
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
