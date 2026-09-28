"use client";

import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import { dashboardNavActive } from "@/lib/workspace/nav";

/** Cursor-shaped Dashboard: Overview, Settings, Usage, Spending, Billing, API, Plugins, stubs. */
const GROUPS: FolderNavGroup[] = [
  {
    items: [
      {
        href: "/activity",
        label: "Overview",
        hint: "Plan and pulse",
        isActive: (p) => dashboardNavActive(p, "overview"),
      },
      {
        href: "/account/profile",
        label: "Settings",
        hint: "Profile and preferences",
        isActive: (p) => dashboardNavActive(p, "settings"),
      },
    ],
  },
  {
    items: [
      {
        href: "/account/usage",
        label: "Usage",
        hint: "Models: Lands, Suggests, Explores",
        isActive: (p) => dashboardNavActive(p, "usage"),
      },
      {
        href: "/account/spending",
        label: "Spending",
        hint: "Plan limits and upgrades",
        isActive: (p) => dashboardNavActive(p, "spending"),
      },
      {
        href: "/account/plan",
        label: "Billing & Invoices",
        hint: "Plan, payment, and invoices",
        isActive: (p) => dashboardNavActive(p, "plan") || dashboardNavActive(p, "billing"),
      },
    ],
  },
  {
    items: [
      {
        href: "/account/api",
        label: "API",
        hint: "Coming soon",
        isActive: (p) => dashboardNavActive(p, "api"),
      },
      {
        href: "/account/plugins",
        label: "Plugins",
        hint: "Coming soon",
        isActive: (p) => dashboardNavActive(p, "plugins"),
      },
      {
        href: "/account/integrations",
        label: "Integrations",
        hint: "Coming soon",
        isActive: (p) => dashboardNavActive(p, "integrations"),
      },
      {
        href: "/account/members",
        label: "Members",
        hint: "Coming soon",
        isActive: (p) => dashboardNavActive(p, "members"),
      },
      {
        href: "/account/desktop",
        label: "Desk",
        hint: "Desk download",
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

export function DashboardRail(props: DashboardRailProps) {
  return (
    <FolderRail
      ariaLabel="Dashboard"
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
