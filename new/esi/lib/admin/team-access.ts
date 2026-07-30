/** Canonical admin access levels shared by UI and API responses. */

export type AdminSource = "env" | "db";

export type AdminCapability =
  | "admin_console"
  | "landing_analytics"
  | "app_analytics"
  | "company_finance"
  | "people_ops"
  | "beta_program"
  | "beta_invites"
  | "beta_testers"
  | "issue_care"
  | "changelog_publish"
  | "team_blog_publish"
  | "view_team_roster"
  | "manage_team_roster";

export type AdminAccessProfile = {
  level: "og" | "team";
  label: string;
  short: string;
  capabilities: AdminCapability[];
  canManageRoster: boolean;
  removableViaUi: boolean;
  configuredIn: string;
};

const CAPABILITY_LABELS: Record<AdminCapability, string> = {
  admin_console: "Admin OS launcher (/admin) and Operations",
  landing_analytics: "Landing analytics (aggregate, no PII)",
  app_analytics: "App & pricing analytics (surfaces, features)",
  company_finance: "Company finance — Admin OS burn strip + ledger (/q8n4x2)",
  people_ops: "People Ops — employees, contractors, onboarding",
  beta_program: "July Beta program hub (leads, payouts, miniapps, access)",
  beta_invites: "Beta invites + send Pro Beta / Pro+ / Plus codes",
  beta_testers: "Beta testers roster, engagement, program windows",
  issue_care: "Issue Care bug queue + fix loop",
  changelog_publish: "Changelog publish to landing & /changelog",
  team_blog_publish: "Team blog publish to landing & /time-travel",
  view_team_roster: "View team access roster",
  manage_team_roster: "Add/remove team admin emails (OG only)",
};

export function capabilityLabel(cap: AdminCapability): string {
  return CAPABILITY_LABELS[cap];
}

const OG_CAPABILITIES: AdminCapability[] = [
  "admin_console",
  "landing_analytics",
  "app_analytics",
  "company_finance",
  "people_ops",
  "beta_program",
  "beta_invites",
  "beta_testers",
  "issue_care",
  "changelog_publish",
  "team_blog_publish",
  "view_team_roster",
  "manage_team_roster",
];

/**
 * Safe defaults for new DB team admins (least privilege).
 * Sensitive caps (finance, people, beta payouts hub) require an explicit OG grant.
 */
const TEAM_DEFAULT_CAPABILITIES: AdminCapability[] = [
  "admin_console",
  "landing_analytics",
  "app_analytics",
  "issue_care",
  "changelog_publish",
  "team_blog_publish",
  "view_team_roster",
];

/** Caps OG may assign to team admins (everything except roster mutate). */
export const TEAM_GRANTABLE_CAPABILITIES: AdminCapability[] = [
  "admin_console",
  "landing_analytics",
  "app_analytics",
  "company_finance",
  "people_ops",
  "beta_program",
  "beta_invites",
  "beta_testers",
  "issue_care",
  "changelog_publish",
  "team_blog_publish",
  "view_team_roster",
];

/** @deprecated alias kept for call sites; equals safe defaults. */
const TEAM_CAPABILITIES = TEAM_DEFAULT_CAPABILITIES;

export function defaultTeamCapabilities(): AdminCapability[] {
  return [...TEAM_DEFAULT_CAPABILITIES];
}

export function accessProfileForSource(source: AdminSource): AdminAccessProfile {
  if (source === "env") {
    return {
      level: "og",
      label: "OG admin",
      short: "Full access + roster control",
      capabilities: OG_CAPABILITIES,
      canManageRoster: true,
      removableViaUi: false,
      configuredIn: "ESI_ADMIN_EMAILS (env / Vercel)",
    };
  }

  return {
    level: "team",
    label: "Team admin",
    short: "Console + analytics + publishing (no finance/payouts by default)",
    capabilities: TEAM_CAPABILITIES,
    canManageRoster: false,
    removableViaUi: true,
    configuredIn: "esi_team_admins (database)",
  };
}

export type SecurityChecklistItem = {
  id: string;
  title: string;
  detail: string;
};

/** What Esi and the inviter should verify before granting access. */
export const SECURITY_BEFORE_ADD: SecurityChecklistItem[] = [
  {
    id: "identity",
    title: "Confirm identity",
    detail:
      "Use a work email you recognize. Admin access is tied to the exact address they sign in with not a nickname or alias.",
  },
  {
    id: "account",
    title: "They need an Esi account on that email",
    detail:
      "They must sign up / sign in with Google or email OTP using the same address you add. Access does not work across different emails.",
  },
  {
    id: "need",
    title: "Least privilege",
    detail:
      "Only add people who need the console: analytics, Issue Care, changelog, or team blog by default. Grant company_finance, people_ops, or beta_program explicitly when required.",
  },
  {
    id: "mfa",
    title: "Secure their login",
    detail:
      "Ask them to enable MFA on their Google (or email) account before you add them. Compromised login = full admin console access.",
  },
  {
    id: "host",
    title: "Same site, same cookies",
    detail:
      "They must use the same host you use (e.g. esi-test or production URL, not a mismatched localhost vs 127.0.0.1). Session cookies are host-scoped.",
  },
  {
    id: "migration",
    title: "Database ready",
    detail:
      "Supabase migrations through 20260709160000 (company finance) must be applied, with SUPABASE_SERVICE_ROLE_KEY set on the deployment.",
  },
];

/** What happens at the moment you click Add. */
export const SECURITY_DURING_ADD: SecurityChecklistItem[] = [
  {
    id: "store",
    title: "Email stored in Supabase",
    detail:
      "The address is saved lowercase in esi_team_admins. No password is set access is granted when they authenticate with that email.",
  },
  {
    id: "audit",
    title: "Audit trail",
    detail: "added_by records which OG admin invited them and created_at records when.",
  },
  {
    id: "immediate",
    title: "Access is immediate",
    detail:
      "After add, they can open /admin as soon as they sign in with the matching email. No separate invite email is sent.",
  },
  {
    id: "no-secrets",
    title: "No secrets are shared",
    detail:
      "They never receive ESI_ADMIN_EMAILS, SUPABASE_SERVICE_ROLE_KEY, STRIPE_SECRET_KEY, or webhook secrets only console UI access.",
  },
];

/** Ongoing obligations after someone is on the team. */
export const SECURITY_AFTER_ADD: SecurityChecklistItem[] = [
  {
    id: "signin",
    title: "They sign in and verify",
    detail:
      "Ask them to sign in, open /admin, and confirm they see the surfaces you granted. Finance ledger and beta payouts require explicit OG capability grants.",
  },
  {
    id: "finance",
    title: "Ledger is company-confidential",
    detail:
      "Company finance strip on /admin plus expenses and fundraising at /q8n4x2. Only grant company_finance to people who should see burn and raise targets.",
  },
  {
    id: "publish",
    title: "Publishing is live",
    detail:
      "Published changelog and team blog entries appear on the landing page and public /changelog and /time-travel routes.",
  },
  {
    id: "beta",
    title: "Beta emails are real sends",
    detail:
      "Accepting a beta applicant emails a real invite code. Only grant beta-invite access to people who should send customer email.",
  },
  {
    id: "remove",
    title: "Remove when they leave",
    detail:
      "Remove DB team admins promptly when someone offboards. OG admins in ESI_ADMIN_EMAILS must be removed from env/Vercel manually.",
  },
  {
    id: "review",
    title: "Review roster periodically",
    detail: "Re-check this list after contractor rotations, role changes, or security incidents.",
  },
];

/** What admins never receive (for transparency). */
export const ADMIN_NEVER_GETS: string[] = [
  "SUPABASE_SERVICE_ROLE_KEY or direct database access",
  "STRIPE_SECRET_KEY, webhook secrets, or payout data",
  "Raw visitor IP addresses or full user agents (analytics are sanitized server-side)",
  "Ability to change ESI_ADMIN_EMAILS from the UI",
  "Other users' passwords or auth tokens",
];

export function addConfirmMessage(email: string): string {
  const profile = accessProfileForSource("db");
  const caps = profile.capabilities.map(capabilityLabel).join("\n• ");
  return [
    `Grant admin access to ${email}?`,
    "",
    `Level: ${profile.label} ${profile.short}`,
    "",
    "They will be able to:",
    `• ${caps}`,
    "",
    "Before continuing, confirm:",
    "• Identity verified",
    "• They have (or will create) an Esi account on this exact email",
    "• MFA encouraged on their login provider",
    "",
    "Proceed?",
  ].join("\n");
}

export function removeConfirmMessage(email: string): string {
  return [
    `Remove ${email} from the admin team?`,
    "",
    "They will immediately lose access to:",
    "• /admin console and /q8n4x2 ledger",
    "• Analytics, Changelog, Team blog, and Beta invites",
    "",
    "Their Esi user account is not deleted only admin access is revoked.",
    "",
    "Proceed?",
  ].join("\n");
}
