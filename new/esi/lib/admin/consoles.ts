import type { AdminCapability } from "@/lib/admin/team-access";

/** Built-in Admin OS console bodies: separate routes, not tabs on one page. */
export type AdminConsoleId =
  | "ops"
  | "finance"
  | "people"
  | "hr"
  | "testers"
  | "beta"
  | "issues"
  | "growth"
  | "landing"
  | "products"
  | "access"
  | "legal"
  | "trust"
  | "rd"
  | "ai"
  | "doud_campus"
  | "studio"
  | "performance";

export type AdminConsoleStatus = "live" | "shell";

export type AdminConsoleCategory =
  | "run"
  | "people"
  | "growth"
  | "product"
  | "company"
  | "design";

export type AdminConsoleDef = {
  id: AdminConsoleId;
  path: string;
  label: string;
  blurb: string;
  /** Capability required to open. null = any admin. */
  capability: AdminCapability | null;
  status: AdminConsoleStatus;
  category: AdminConsoleCategory;
  /** Optional card accent (CSS color). Overridable in Studio prefs. */
  accent?: string;
};

export const ADMIN_CONSOLE_CATEGORY_LABELS: Record<AdminConsoleCategory, string> = {
  run: "Run the day",
  people: "People & program",
  growth: "Growth",
  product: "Product & R&D",
  company: "Company",
  design: "Design Admin OS",
};

export const ADMIN_CONSOLES: AdminConsoleDef[] = [
  {
    id: "ops",
    path: "/admin/ops",
    label: "Operations",
    blurb: "Calendar, testing station, todos, team chat: day-to-day run",
    capability: null,
    status: "live",
    category: "run",
    accent: "#fb923c",
  },
  {
    id: "finance",
    path: "/admin/finance",
    label: "Finance",
    blurb: "Burn, runway, dues, and the company ledger",
    capability: "company_finance",
    status: "live",
    category: "company",
    accent: "#4ade80",
  },
  {
    id: "people",
    path: "/admin/people",
    label: "People",
    blurb: "Employees and contractors: who works for Esi",
    capability: "people_ops",
    status: "live",
    category: "people",
    accent: "#60a5fa",
  },
  {
    id: "hr",
    path: "/admin/hr",
    label: "HR",
    blurb: "Hire pipeline before employment: careers ATS intake",
    capability: null,
    status: "shell",
    category: "people",
    accent: "#a78bfa",
  },
  {
    id: "testers",
    path: "/admin/testers",
    label: "Testers",
    blurb: "Accepted beta tester roster, engagement, program windows",
    capability: "beta_testers",
    status: "live",
    category: "people",
    accent: "#f472b6",
  },
  {
    id: "beta",
    path: "/admin/beta",
    label: "Beta hub",
    blurb:
      "Tester submissions + agreements — open Submissions tab (path /admin/beta)",
    capability: "issue_care",
    status: "live",
    category: "people",
    accent: "#fb7185",
  },
  {
    id: "performance",
    path: "/admin/performance",
    label: "Performance",
    blurb: "Employees, testers (discount ladder), founders, advisors, VC lens",
    capability: null,
    status: "live",
    category: "people",
    accent: "#f59e0b",
  },
  {
    id: "issues",
    path: "/admin/issues",
    label: "Issues",
    blurb: "Bug / UX queue and fix loop (all sources; Beta hub also at /admin/beta)",
    capability: "issue_care",
    status: "live",
    category: "run",
    accent: "#f87171",
  },
  {
    id: "growth",
    path: "/admin/growth",
    label: "Growth",
    blurb: "Head Leads, payouts, invites, program miniapps",
    capability: "beta_program",
    status: "live",
    category: "growth",
    accent: "#38bdf8",
  },
  {
    id: "legal",
    path: "/admin/legal",
    label: "Legal",
    blurb: "Temp engineer agreements, beta contracts, and acceptances",
    capability: "beta_program",
    status: "live",
    category: "company",
    accent: "#c4b5fd",
  },
  {
    id: "trust",
    path: "/admin/trust",
    label: "Trust",
    blurb: "SOC 2 control registry, evidence, exceptions, policies, and vendors",
    capability: null,
    status: "live",
    category: "company",
    accent: "#34d399",
  },
  {
    id: "landing",
    path: "/admin/landing",
    label: "Landing",
    blurb: "Landing analytics, changelog, and team blog",
    capability: "landing_analytics",
    status: "live",
    category: "growth",
    accent: "#fbbf24",
  },
  {
    id: "products",
    path: "/admin/products",
    label: "Products",
    blurb: "Feature rings, geo rollout, and release travel",
    capability: "beta_program",
    status: "live",
    category: "product",
    accent: "#2dd4bf",
  },
  {
    id: "rd",
    path: "/admin/rd",
    label: "R&D",
    blurb: "Experiments, research notes, and early product tracks",
    capability: null,
    status: "live",
    category: "product",
    accent: "#e879f9",
  },
  {
    id: "ai",
    path: "/admin/ai",
    label: "AI data",
    blurb: "User fields Doud may use, plus opted-in Doud and Esi activity",
    capability: "app_analytics",
    status: "live",
    category: "product",
    accent: "#67e8f9",
  },
  {
    id: "doud_campus",
    path: "/admin/doud-campus",
    label: "Doud Campus",
    blurb: "Campus signups by school and meeting time, lounge groups, and unnamed usage.",
    capability: "app_analytics",
    status: "live",
    category: "product",
    accent: "#a3e635",
  },
  {
    id: "access",
    path: "/admin/access",
    label: "Access",
    blurb: "Who can open Admin OS and what they can do",
    capability: "view_team_roster",
    status: "live",
    category: "company",
    accent: "#94a3b8",
  },
  {
    id: "studio",
    path: "/admin/studio",
    label: "Studio",
    blurb: "Add consoles, reorder the launcher, and design Admin OS yourself",
    capability: null,
    status: "live",
    category: "design",
    accent: "#f5f5f7",
  },
];

export function getConsole(id: AdminConsoleId): AdminConsoleDef {
  const found = ADMIN_CONSOLES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown admin console: ${id}`);
  return found;
}

export function isBuiltInConsoleId(id: string): id is AdminConsoleId {
  return ADMIN_CONSOLES.some((c) => c.id === id);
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
  if (tab === "legal") return "/admin/legal";
  if (tab === "trust") return "/admin/trust";
  if (tab === "rd" || tab === "research") return "/admin/rd";
  if (tab === "ai" || tab === "doud_ai") return "/admin/ai";
  if (tab === "doud_campus" || tab === "douds") return "/admin/doud-campus";
  if (tab === "studio") return "/admin/studio";
  if (tab === "performance" || tab === "perf") return "/admin/performance";
  if (tab === "beta_program" || tab === "lead_pay" || tab === "beta" || tab === "host_calendar") {
    const p =
      panel ||
      (tab === "lead_pay"
        ? "payouts"
        : tab === "beta"
          ? "invites"
          : tab === "host_calendar"
            ? "calendar"
            : null);
    // Legal moved to its own console; keep deep-link friendly.
    if (p === "legal") return "/admin/legal";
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
