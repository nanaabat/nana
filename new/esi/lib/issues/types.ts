/** Issue Care domain types + constants. */

export const ISSUE_PRODUCTS = [
  "echo",
  "chronicle",
  "vault",
  "portfolio",
  "desktop",
  "orwrd",
  "mist",
  "inum",
  "billing",
  "system",
  "network",
  "unknown",
] as const;
export type IssueProduct = (typeof ISSUE_PRODUCTS)[number];

export const ISSUE_CATEGORIES = [
  "bug",
  "design",
  "ux",
  "performance",
  "feature",
  "praise",
  "access",
  "data_loss",
  "crash",
  "network",
  "other",
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const ISSUE_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];

export const ISSUE_ENVIRONMENTS = ["beta", "production", "staging"] as const;
export type IssueEnvironment = (typeof ISSUE_ENVIRONMENTS)[number];

export const ISSUE_STATUSES = [
  "open",
  "triaging",
  "need_info",
  "in_progress",
  "fixed",
  "wont_fix",
  "duplicate",
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const ISSUE_SOURCES = [
  "test_window_email",
  "meeting_form",
  "in_app",
  "lounge_promote",
  "crash",
  "admin",
  "weekly_checkin",
  "beta_hub",
] as const;
export type IssueSource = (typeof ISSUE_SOURCES)[number];

export const ISSUE_SENTIMENTS = ["love", "hate", "mixed", "neutral"] as const;
export type IssueSentiment = (typeof ISSUE_SENTIMENTS)[number];

export const ISSUE_COHORTS = ["invited", "applied", "beta", "head_lead", "team"] as const;
export type IssueCohort = (typeof ISSUE_COHORTS)[number];

export const PROMPT_STAGES = [
  "morning",
  "during",
  "eod",
  "weekly",
  "manual",
  "manual_weekly",
] as const;
export type PromptStage = (typeof PROMPT_STAGES)[number];

export const CHECKIN_RESPONSES = [
  "all_good",
  "did_not_test",
  "had_problems",
  "change_hours",
  "pause",
  "need_call",
] as const;
export type CheckinResponse = (typeof CHECKIN_RESPONSES)[number];

export const ISSUE_PRODUCT_LABELS: Record<IssueProduct, string> = {
  echo: "Echo / OOO connect",
  chronicle: "Chronicle / Time machine",
  vault: "Vault",
  portfolio: "Portfolio / II.I",
  desktop: "Desktop / Esi desk",
  orwrd: "Orwrd",
  mist: "Mist",
  inum: "Inum",
  billing: "Billing / account",
  system: "System",
  network: "Network",
  unknown: "Other",
};

export const ISSUE_CATEGORY_LABELS: Record<IssueCategory, string> = {
  bug: "Bug",
  design: "Design issue",
  ux: "UX confusion",
  performance: "Performance",
  feature: "Feature request",
  praise: "Praise",
  access: "Access",
  data_loss: "Data loss",
  crash: "Crash",
  network: "Network",
  other: "Other",
};

/** Quick chips that prefill product + title (+ optional category). */
export const BETA_REPORT_QUICK_CHIPS = [
  {
    id: "echo_connect",
    label: "Echo / OOO connect is not working",
    product: "echo" as IssueProduct,
    category: "bug" as IssueCategory,
    title: "Echo / OOO connect is not working",
  },
  {
    id: "chronicle_stuck",
    label: "Chronicle / Time machine feels stuck",
    product: "chronicle" as IssueProduct,
    category: "ux" as IssueCategory,
    title: "Chronicle / Time machine feels stuck",
  },
  {
    id: "vault_confusing",
    label: "Vault is confusing",
    product: "vault" as IssueProduct,
    category: "design" as IssueCategory,
    title: "Vault is confusing",
  },
  {
    id: "desktop_install",
    label: "Desktop / Echo install issue",
    product: "desktop" as IssueProduct,
    category: "bug" as IssueCategory,
    title: "Desktop / Echo install issue",
  },
] as const;

export const ISSUE_SEVERITY_LABELS: Record<IssueSeverity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  open: "Open",
  triaging: "Triaging",
  need_info: "Need info",
  in_progress: "In progress",
  fixed: "Fixed",
  wont_fix: "Won't fix",
  duplicate: "Duplicate",
};

export const BETA_PROGRAM_MONTH_DAYS = 30;

export function isIssueProduct(v: string): v is IssueProduct {
  return (ISSUE_PRODUCTS as readonly string[]).includes(v);
}
export function isIssueCategory(v: string): v is IssueCategory {
  return (ISSUE_CATEGORIES as readonly string[]).includes(v);
}
export function isIssueSeverity(v: string): v is IssueSeverity {
  return (ISSUE_SEVERITIES as readonly string[]).includes(v);
}
export function isIssueEnvironment(v: string): v is IssueEnvironment {
  return (ISSUE_ENVIRONMENTS as readonly string[]).includes(v);
}
export function isIssueStatus(v: string): v is IssueStatus {
  return (ISSUE_STATUSES as readonly string[]).includes(v);
}
export function isIssueSource(v: string): v is IssueSource {
  return (ISSUE_SOURCES as readonly string[]).includes(v);
}
export function isIssueSentiment(v: string): v is IssueSentiment {
  return (ISSUE_SENTIMENTS as readonly string[]).includes(v);
}
export function isCheckinResponse(v: string): v is CheckinResponse {
  return (CHECKIN_RESPONSES as readonly string[]).includes(v);
}

/** Normalize title+product+category for similar-issue grouping. */
export function issueFingerprint(input: {
  title: string;
  product: string;
  category: string;
}): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .slice(0, 120);
  return `${input.product}|${input.category}|${norm(input.title)}`;
}

/** Production or system/network live impact → pin + raise severity floor. */
export function applyProductionPriority(input: {
  environment: IssueEnvironment;
  product: IssueProduct;
  severity: IssueSeverity;
}): { severity: IssueSeverity; pinned: boolean } {
  const isProdImpact =
    input.environment === "production" ||
    input.product === "system" ||
    input.product === "network";
  if (!isProdImpact) return { severity: input.severity, pinned: false };
  const order: IssueSeverity[] = ["low", "medium", "high", "critical"];
  const floor: IssueSeverity = "high";
  const sev =
    order.indexOf(input.severity) < order.indexOf(floor) ? floor : input.severity;
  return { severity: sev, pinned: true };
}
