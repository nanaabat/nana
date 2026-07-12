/**
 * July Beta / Head Lead program miniapp registry.
 *
 * Visibility:
 * - public     → anyone (marketing / apply surfaces)
 * - private    → company admins only (/admin)
 * - restricted → specific people (Head Leads, hosts, allowlisted emails)
 */

export type ProgramMiniappVisibility = "public" | "private" | "restricted";

export type ProgramMiniappAudience =
  | "everyone"
  | "admins"
  | "head_leads"
  | "scheduler_hosts"
  | "allowlist";

export type ProgramMiniapp = {
  id: string;
  title: string;
  blurb: string;
  href: string;
  /** Where the UI lives for admins (sub-panel id in Beta Program hub). */
  adminPanel?: ProgramHubPanelId;
  visibility: ProgramMiniappVisibility;
  audience: ProgramMiniappAudience;
  /** Open in same tab vs external marketing page. */
  external?: boolean;
};

export type ProgramHubPanelId =
  | "overview"
  | "miniapps"
  | "leads"
  | "payouts"
  | "invites"
  | "legal"
  | "calendar"
  | "access";

export const PROGRAM_HUB_PANELS: {
  id: ProgramHubPanelId;
  label: string;
  blurb: string;
}[] = [
  {
    id: "overview",
    label: "Overview",
    blurb: "July goals, unit economics, and live scoreboard",
  },
  {
    id: "miniapps",
    label: "Miniapps",
    blurb: "Public, private, and restricted tools for the program",
  },
  {
    id: "leads",
    label: "Head Leads",
    blurb: "Roster, cohorts, payout policy, pod progress",
  },
  {
    id: "payouts",
    label: "Payouts",
    blurb: "Accrue agreed per-tester shares and post payroll OPEX",
  },
  {
    id: "invites",
    label: "Invites",
    blurb: "Accept beta applicants and email codes",
  },
  {
    id: "legal",
    label: "Legal",
    blurb: "Beta agreement & Head Lead contract — email on onboard",
  },
  {
    id: "calendar",
    label: "Calendar",
    blurb: "Intro calls, office hours, host prep",
  },
  {
    id: "access",
    label: "Access",
    blurb: "Who can open restricted miniapps",
  },
];

/** Canonical catalog: admin hub + public/restricted portals. */
export const PROGRAM_MINIAPPS: readonly ProgramMiniapp[] = [
  {
    id: "warm-join",
    title: "Warm join",
    blurb: "Known contacts: kickoff next week, pick beta or Head Lead, get commitment email.",
    href: "/join-beta",
    visibility: "public",
    audience: "everyone",
    external: true,
  },
  {
    id: "head-lead-apply",
    title: "Head Lead apply",
    blurb: "Public hiring page: hours, train schedule, on-page apply.",
    href: "/beta-leads",
    visibility: "public",
    audience: "everyone",
    external: true,
  },
  {
    id: "paid-beta-join",
    title: "Paid beta join",
    blurb: "Applicant flow: email, intro call this week, invite after approve.",
    href: "/beta",
    visibility: "public",
    audience: "everyone",
    external: true,
  },
  {
    id: "waitlist",
    title: "Waitlist",
    blurb: "Free viral list toward 1M. Marketing engine.",
    href: "/waitlist",
    visibility: "public",
    audience: "everyone",
    external: true,
  },
  {
    id: "beta-lounge",
    title: "Beta lounge",
    blurb: "Paid-member community (requires active beta membership).",
    href: "/beta-lounge",
    visibility: "restricted",
    audience: "allowlist",
    external: true,
  },
  {
    id: "lead-portal",
    title: "Head Lead portal",
    blurb: "Pod progress, pay owed, training checklist. Head Leads only.",
    href: "/lead",
    adminPanel: "leads",
    visibility: "restricted",
    audience: "head_leads",
  },
  {
    id: "applications-inbox",
    title: "Applications inbox",
    blurb: "Read beta and Head Lead applications as emails; approve codes.",
    href: "/admin/application",
    visibility: "private",
    audience: "admins",
  },
  {
    id: "program-overview",
    title: "Program overview",
    blurb: "Internal scoreboard: seats, waitlist path, company pilots.",
    href: "/admin?tab=beta_program&panel=overview",
    adminPanel: "overview",
    visibility: "private",
    audience: "admins",
  },
  {
    id: "company-finance",
    title: "Company ledger",
    blurb: "Opaque ops ledger — expenses, burn/runway, seed prep, fundraising.",
    href: "/q8n4x2",
    visibility: "private",
    audience: "admins",
    external: true,
  },
  {
    id: "lead-payouts",
    title: "Lead payouts",
    blurb: "Accrue and mark paid; posts payroll to Finance.",
    href: "/admin?tab=beta_program&panel=payouts",
    adminPanel: "payouts",
    visibility: "private",
    audience: "admins",
  },
  {
    id: "beta-invites",
    title: "Beta invites",
    blurb: "Accept / reject applicants and email invite codes.",
    href: "/admin?tab=beta_program&panel=invites",
    adminPanel: "invites",
    visibility: "private",
    audience: "admins",
  },
  {
    id: "beta-legal",
    title: "Beta legal",
    blurb: "Beta agreement & Head Lead contract; email when onboarding.",
    href: "/admin?tab=beta_program&panel=legal",
    adminPanel: "legal",
    visibility: "private",
    audience: "admins",
  },
  {
    id: "host-calendar",
    title: "Host calendar",
    blurb: "Intro and office sessions. Scheduler hosts only.",
    href: "/admin?tab=beta_program&panel=calendar",
    adminPanel: "calendar",
    visibility: "restricted",
    audience: "scheduler_hosts",
  },
  {
    id: "access-grants",
    title: "Access grants",
    blurb: "Allowlist emails for restricted miniapps.",
    href: "/admin?tab=beta_program&panel=access",
    adminPanel: "access",
    visibility: "private",
    audience: "admins",
  },
] as const;

export function miniappsByVisibility(
  visibility: ProgramMiniappVisibility,
): ProgramMiniapp[] {
  return PROGRAM_MINIAPPS.filter((m) => m.visibility === visibility);
}

export function getProgramMiniapp(id: string): ProgramMiniapp | undefined {
  return PROGRAM_MINIAPPS.find((m) => m.id === id);
}

export const VISIBILITY_COPY: Record<
  ProgramMiniappVisibility,
  { label: string; detail: string }
> = {
  public: {
    label: "Public",
    detail: "Open on the marketing site. No login required to view.",
  },
  private: {
    label: "Private",
    detail: "Company admins only inside /admin.",
  },
  restricted: {
    label: "Restricted",
    detail: "Specific people: Head Leads, hosts, or an email allowlist.",
  },
};
