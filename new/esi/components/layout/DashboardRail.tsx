"use client";

import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import { dashboardNavActive } from "@/lib/workspace/nav";

const GROUPS: FolderNavGroup[] = [
  {
    items: [
      {
        href: "/activity",
        label: "Overview",
        isActive: (p) => dashboardNavActive(p, "overview"),
      },
      {
        href: "/account/profile",
        label: "Settings",
        isActive: (p) => dashboardNavActive(p, "settings"),
      },
    ],
  },
  {
    items: [
      {
        href: "/account/plan",
        label: "Plan",
        isActive: (p) => dashboardNavActive(p, "plan"),
      },
      {
        href: "/account/desktop",
        label: "Desktop",
        isActive: (p) => dashboardNavActive(p, "desktop"),
      },
      {
        href: "/billing",
        label: "Billing",
        isActive: (p) => dashboardNavActive(p, "billing"),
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

/** Cursor-style dashboard mini-folder. */
export function DashboardRail(props: DashboardRailProps) {
  return (
    <FolderRail
      ariaLabel="Dashboard"
      backHref="/studio"
      backLabel="Back to Time Machine"
      groups={GROUPS}
      userName={props.userName}
      userEmail={props.userEmail}
      planLabel={props.planLabel}
      appVersion={props.appVersion}
      isAdmin={props.isAdmin}
    />
  );
}
