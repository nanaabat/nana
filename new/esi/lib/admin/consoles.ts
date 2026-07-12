import type { AdminCapability } from "@/lib/admin/team-access";

/** Admin OS console bodies — separate routes, not tabs on one page. */
export type AdminConsoleId =
  | "ops"
  | "finance"
  | "people"
  | "hr"
  | "testers"
  | "issues"
  | "growth"
  | "landing"
  | "products"
  | "access";

export type AdminConsoleStatus = "live" | "shell";

export type AdminConsoleDef = {
  id: AdminConsoleId;
  path: string;
  label: string;
  blurb: string;
  /** Capability required to open. null = any admin. */
  capability: AdminCapability | null;
  status: AdminConsoleStatus;
};

export const ADMIN_CONSOLES: AdminConsoleDef[] = [
  {
    id: "ops",
    path: "/admin/ops",
    label: "Operations",
    blurb: "Calendar, team chat, and applications inbox — day-to-day run",
    capability: null,
    status: "live",
  },
  {
    id: "finance",
    path: "/admin/finance",
    label: "Finance",
    blurb: "Burn, runway, dues, and the company ledger",
    capability: "company_finance",
    status: "live",
  },
  {
    id: "people",
    path: "/admin/people",
    label: "People",
    blurb: "Employees and contractors — who works for Esi",
    capability: "people_ops",
    status: "live",
  },
  {
    id: "hr",
    path: "/admin/hr",
    label: "HR",
    blurb: "Hire pipeline before employment — careers ATS intake",
    capability: null,
    status: "shell",
  },
  {
    id: "testers",
    path: "/admin/testers",
    label: "Testers",
    blurb: "Accepted beta tester roster, engagement, program windows",
    capability: "beta_testers",
    status: "live",
  },
  {
    id: "issues",
    path: "/admin/issues",
    label: "Issues",
    blurb: "Bug / UX queue and fix loop",
    capability: "issue_care",
    status: "live",
  },
  {
    id: "growth",
    path: "/admin/growth",
    label: "Growth",
    blurb: "Head Leads, payouts, invites, legal, program miniapps",
    capability: "beta_program",
    status: "live",
  },
  {
    id: "landing",
    path: "/admin/landing",
    label: "Landing",
    blurb: "Landing analytics, changelog, and team blog",
    capability: "landing_analytics",
    status: "live",
  },
  {
    id: "products",
    path: "/admin/products",
    label: "Products",
    blurb: "Product surfaces and restricted miniapp access grants",
    capability: "beta_program",
    status: "shell",
  },
  {
    id: "access",
    path: "/admin/access",
    label: "Access",
    blurb: "Who can open Admin OS and what they can do",
    capability: "view_team_roster",
    status: "live",
  },
];

export function getConsole(id: AdminConsoleId): AdminConsoleDef {
  const found = ADMIN_CONSOLES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown admin console: ${id}`);
  return found;
}

export function consoleVisible(
  console: AdminConsoleDef,
  capabilities: AdminCapability[] | undefined,
): boolean {
  if (!console.capability) return true;
  if (!capabilities?.length) return false;
  return capabilities.includes(console.capability);
}

/** Map legacy /admin?tab= values to console paths (and optional panel). */
export function redirectPathForLegacyTab(
  tab: string | undefined,
  panel?: string | undefined,
): string | null {
  if (!tab) return null;
  if (tab === "finance") return "/admin/finance";
  if (tab === "people") return "/admin/people";
  if (tab === "beta_testers") return "/admin/testers";
  if (tab === "issue_care") return "/admin/issues";
  if (tab === "beta_program" || tab === "lead_pay" || tab === "beta" || tab === "host_calendar") {
    const p =
      panel ||
      (tab === "lead_pay" ? "payouts" : tab === "beta" ? "invites" : tab === "host_calendar" ? "calendar" : null);
    return p ? `/admin/growth?panel=${encodeURIComponent(p)}` : "/admin/growth";
  }
  if (tab === "analytics" || tab === "changelog" || tab === "team_news") {
    const section =
      tab === "changelog" ? "changelog" : tab === "team_news" ? "team_news" : "analytics";
    return `/admin/landing?section=${section}`;
  }
  if (tab === "calendar" || tab === "team_chat") {
    const section = tab === "team_chat" ? "chat" : "calendar";
    return `/admin/ops?section=${section}`;
  }
  if (tab === "team") return "/admin/access";
  return null;
}
