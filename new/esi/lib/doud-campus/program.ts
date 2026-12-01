import { BETA_CAD_SOFTWARES, BETA_VERSIONING_TOOLS } from "@/lib/beta/design-tools";
import { doudCampusSaveCardOnlyAtCheckout } from "@/lib/doud-campus/billing-delay";

/** Student .edu addresses only. The domain must end in .edu. */
export function isEduEmail(raw: string): boolean {
  const email = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.edu$/.test(email);
}

const EMAIL_SUFFIXES = new Set(["com", "org", "net", "co", "io", "me", "uk", "ca", "us"]);

/**
 * They type the school address. We add .edu.
 * you@school and you@school.edu both become you@school.edu.
 */
export function finishEduEmail(raw: string): string | null {
  const value = raw.trim().toLowerCase().replace(/\s+/g, "");
  const at = value.indexOf("@");
  if (at <= 0 || value.indexOf("@", at + 1) !== -1) return null;
  const local = value.slice(0, at);
  let domain = value.slice(at + 1).replace(/\.+$/, "");
  if (!local || !domain) return null;
  if (!domain.endsWith(".edu")) {
    const last = domain.includes(".") ? (domain.split(".").pop() ?? "") : "";
    if (last && EMAIL_SUFFIXES.has(last)) {
      domain = `${domain.slice(0, -(last.length + 1))}.edu`;
    } else {
      domain = `${domain}.edu`;
    }
  }
  const email = `${local}@${domain}`;
  return isEduEmail(email) ? email : null;
}

/**
 * First calendar month waived when billing is enabled.
 * While ESI_DOUD_CAMPUS_BILLING_ENABLED is unset/false, checkout is card-only ($0) and Stripe pause_collection blocks charges.
 */
export const DOUD_CAMPUS_FIRST_MONTH_FREE = true;

export function doudCampusFreeAtCheckout(firstMonthWaivedByStaff: boolean): boolean {
  return DOUD_CAMPUS_FIRST_MONTH_FREE || firstMonthWaivedByStaff || doudCampusSaveCardOnlyAtCheckout();
}

export const DOUD_CAMPUS_STUDENT_PRICE_USD = 11.11;
export const DOUD_CAMPUS_STUDENT_PRICE_CENTS = 1111;
export const DOUD_CAMPUS_STRIPE_PRODUCT = "doud_campus_student";

export function isDoudCampusStudentProduct(product: string | null | undefined): boolean {
  return (product ?? "").trim() === DOUD_CAMPUS_STRIPE_PRODUCT;
}

export const DOUD_CAMPUS_LEVELS = [
  { id: "undergraduate", label: "Undergraduate" },
  { id: "graduate", label: "Graduate" },
] as const;

export type DoudCampusLevel = (typeof DOUD_CAMPUS_LEVELS)[number]["id"];

export const DOUD_CAMPUS_DAY_PAIRS = [
  { id: "tue_thu", label: "Tuesday and Thursday" },
  { id: "mon_wed", label: "Monday and Wednesday" },
] as const;

export type DoudCampusDayPair = (typeof DOUD_CAMPUS_DAY_PAIRS)[number]["id"];

export const DOUD_CAMPUS_TIMES = [
  { id: "h0900", band: "Morning", label: "9-10", hours: "9:00-10:00am ET" },
  { id: "h1000", band: "Morning", label: "10-11", hours: "10:00-11:00am ET" },
  { id: "h1300", band: "Afternoon", label: "1-2", hours: "1:00-2:00pm ET" },
  { id: "h1400", band: "Afternoon", label: "2-3", hours: "2:00-3:00pm ET" },
  { id: "h1800", band: "Evening", label: "6-7", hours: "6:00-7:00pm ET" },
  { id: "h1900", band: "Evening", label: "7-8", hours: "7:00-8:00pm ET" },
] as const;

export type DoudCampusTimeOfDay = (typeof DOUD_CAMPUS_TIMES)[number]["id"];

/** Hourly Monday and Wednesday slots. Students rank the ones they can meet. */
export const DOUD_CAMPUS_SLOTS = [
  { id: "mw_0900", label: "Monday and Wednesday", hours: "9:00-10:00am ET", band: "morning" },
  { id: "mw_1000", label: "Monday and Wednesday", hours: "10:00-11:00am ET", band: "morning" },
  { id: "mw_1300", label: "Monday and Wednesday", hours: "1:00-2:00pm ET", band: "afternoon" },
  { id: "mw_1400", label: "Monday and Wednesday", hours: "2:00-3:00pm ET", band: "afternoon" },
  { id: "mw_1600", label: "Monday and Wednesday", hours: "4:00-5:00pm ET", band: "evening" },
  { id: "mw_1700", label: "Monday and Wednesday", hours: "5:00-6:00pm ET", band: "evening" },
  { id: "mw_1800", label: "Monday and Wednesday", hours: "6:00-7:00pm ET", band: "evening" },
  { id: "mw_1900", label: "Monday and Wednesday", hours: "7:00-8:00pm ET", band: "evening" },
] as const;

export type DoudCampusSlotId = (typeof DOUD_CAMPUS_SLOTS)[number]["id"];

/** At least two ranked hours so a group can move to the next choice. */
export const DOUD_CAMPUS_MIN_RANKS = 2;

export const DOUD_CAMPUS_AI_TOOLS = [
  { id: "chatgpt", label: "ChatGPT" },
  { id: "claude", label: "Claude" },
  { id: "gemini", label: "Gemini" },
  { id: "copilot", label: "Copilot" },
  { id: "midjourney", label: "Midjourney" },
  { id: "cursor", label: "Cursor" },
  { id: "none", label: "None" },
  { id: "other", label: "Other" },
] as const;

export type DoudCampusAiToolId = (typeof DOUD_CAMPUS_AI_TOOLS)[number]["id"];

export const DOUD_CAMPUS_TERMS = {
  slug: "doud-campus-beta",
  href: "/legal/doud-campus-beta",
  title: "Doud Campus Terms",
  version: "2026-10-05",
  lastUpdated: "October 5, 2026",
} as const;

export const DOUD_CAMPUS_PRIVACY = {
  slug: "doud-campus-privacy",
  href: "/legal/doud-campus-privacy",
  title: "Doud Campus Privacy",
  version: "2026-10-05",
  lastUpdated: "October 5, 2026",
} as const;

// TODO(doud-legal): no Doud inbox exists in the repo. This address stays until Praise names one.
export const DOUD_CAMPUS_SUPPORT_EMAIL = "admin@tryesi.com";

/** After Google sign-in, before payment. */
export const DOUD_CAMPUS_PRICING_PATH = "/joindoudcampus/pricing";

/** Our checkout page. Not Stripe hosted checkout, and not Esi Pro. */
export const DOUD_CAMPUS_CHECKOUT_PRODUCT = "doud-campus";

export function doudCampusOwnCheckoutPath(planId: string): string {
  return `/checkout?product=${DOUD_CAMPUS_CHECKOUT_PRODUCT}&plan=${encodeURIComponent(planId)}`;
}

export function isDoudCampusOwnCheckoutPath(path: string | null | undefined): boolean {
  if (!path) return false;
  return (
    path.startsWith(`/checkout?product=${DOUD_CAMPUS_CHECKOUT_PRODUCT}`) ||
    path.startsWith("/checkout?product=doud_campus")
  );
}

export function isDoudCampusPostAuthPath(path: string | null | undefined): boolean {
  if (!path) return false;
  return (
    path === "/doudcampus" ||
    path.startsWith("/doudcampus?") ||
    path === DOUD_CAMPUS_PRICING_PATH ||
    path.startsWith("/joindoudcampus") ||
    isDoudCampusOwnCheckoutPath(path)
  );
}

/** 3 x $11.11. Shown as the comparison, not charged. */
export const DOUD_CAMPUS_TERM_COMPARE_CENTS = 3333;
export const DOUD_CAMPUS_TERM_COMPARE_USD = 33.33;
/** 3 months paid in one charge. */
export const DOUD_CAMPUS_TERM_CENTS = 3000;
export const DOUD_CAMPUS_TERM_USD = 30;
/** 12 x $11.11. Shown as the comparison, not charged. */
export const DOUD_CAMPUS_YEAR_COMPARE_CENTS = 13332;
export const DOUD_CAMPUS_YEAR_COMPARE_USD = 133.32;
export const DOUD_CAMPUS_YEAR_CENTS = 12000;
export const DOUD_CAMPUS_YEAR_USD = 120;
export const DOUD_CAMPUS_YEAR_SAVE_USD = 13.32;

/** Checkout page only. Pricing cards do not repeat charge, renewal, or cancel. */
export const DOUD_CAMPUS_CHECKOUT_CANCEL =
  "Cancel anytime in Dashboard → Billing, or in the Stripe Customer Portal. Cancellation stops future renewals.";

export const DOUD_CAMPUS_INVITE_ONLY = "Invite only";
export const DOUD_CAMPUS_STUDENT_SUBTITLE = "For students";
export const DOUD_CAMPUS_STUDENT_ACCESS = "Same Doud access as Pro, at student pricing.";
export const DOUD_CAMPUS_INCLUDES_LABEL = "Doud Campus includes";
export const DOUD_CAMPUS_STUDENT_VERIFICATION = "Student verification required";

/** Student and Pro share this list. Do not fork a second copy. */
export const coreDoudFeatures = [
  "Version and restore your work",
  "See your project's history in Chronicle",
  "Compare changes",
  "Work across Vaults",
  "Invite people to your Vaults",
  "Standard Doud usage",
  "Standard project memory",
] as const;

export const doudCampusIncludes = ["Cross-school crews, live twice a week"] as const;

export const DOUD_CAMPUS_PRO_PLUS_FEATURES = [
  "Up to 5x Pro usage",
  "4x Pro project memory",
  "Higher Vault limits",
  "Higher collaboration limits",
] as const;

export const DOUD_CAMPUS_ULTRA_FEATURES = [
  "Up to 20x Pro usage",
  "20x Pro project memory",
  "Highest Vault limits",
  "Highest collaboration limits",
  "Built for large and long-running projects",
] as const;

export const DOUD_CAMPUS_STUDENT_CHECKOUTS = [
  {
    id: "month",
    label: "Monthly",
    cents: DOUD_CAMPUS_STUDENT_PRICE_CENTS,
    usd: DOUD_CAMPUS_STUDENT_PRICE_USD,
    mode: "subscription",
    interval: "month",
    intervalCount: 1,
    highlighted: true,
    period: "per month",
    billed: "Billed monthly",
    disclosure:
      "Aba HQ, Inc. $11.11 charged today. Renews automatically at $11.11 every month until canceled. Cancel anytime in Dashboard → Billing, or in the Stripe Customer Portal. Cancellation stops future renewals.",
    cta: "Continue to checkout · $11.11 today",
  },
  {
    id: "term",
    label: "3 months",
    cents: DOUD_CAMPUS_TERM_CENTS,
    usd: DOUD_CAMPUS_TERM_USD,
    mode: "subscription",
    interval: "month",
    intervalCount: 3,
    highlighted: false,
    period: "every 3 months",
    billed: "Billed every 3 months",
    equivalent: "Equivalent to $10/month.",
    disclosure:
      "Aba HQ, Inc. $30 charged today, paid in full for 3 months. Equivalent to $10/month. Renews automatically at $30 every 3 months until canceled. Cancel anytime in Dashboard → Billing, or in the Stripe Customer Portal. Cancellation stops future renewals.",
    cta: "Continue to checkout · $30 today",
    compareUsd: DOUD_CAMPUS_TERM_COMPARE_USD,
  },
  {
    id: "year",
    label: "Yearly",
    cents: DOUD_CAMPUS_YEAR_CENTS,
    usd: DOUD_CAMPUS_YEAR_USD,
    mode: "subscription",
    interval: "year",
    intervalCount: 1,
    highlighted: false,
    period: "per year",
    billed: "Billed yearly",
    equivalent: "Equivalent to $10/month.",
    disclosure:
      "Aba HQ, Inc. $120 charged today. Equivalent to $10/month. Renews automatically at $120 each year until canceled. Cancel anytime in Dashboard → Billing, or in the Stripe Customer Portal. Cancellation stops future renewals.",
    cta: "Continue to checkout · $120 today",
    compareUsd: DOUD_CAMPUS_YEAR_COMPARE_USD,
    saveUsd: DOUD_CAMPUS_YEAR_SAVE_USD,
  },
] as const;

export type DoudCampusCheckoutId = (typeof DOUD_CAMPUS_STUDENT_CHECKOUTS)[number]["id"];

/** Visible prices only. These ids must not open Stripe. Ultra stays a starting price. */
export const DOUD_CAMPUS_INDIVIDUAL_SHOWS = [
  {
    id: "pro-beta",
    label: "Pro Beta",
    subtitle: "For everyday creative work",
    usd: 33.99,
    cents: 3399,
    period: "per month",
  },
  {
    id: "pro-plus",
    label: "Pro+ Beta",
    subtitle: "For bigger projects and heavier use",
    usd: 66.99,
    cents: 6699,
    period: "per month",
    includesLabel: "Everything in Pro, plus:",
  },
  {
    id: "ultra",
    label: "Ultra Beta",
    subtitle: "For people working in Doud all day",
    usd: 222.99,
    cents: 22299,
    starting: true,
    period: "per month",
    startingLabel: "Starting at",
    startingNote: "Starting price.",
    includesLabel: "Everything in Pro+, plus:",
  },
] as const;

export type DoudCampusCheckoutPlan = (typeof DOUD_CAMPUS_STUDENT_CHECKOUTS)[number];

export function doudCampusCheckoutPlan(id: string | null | undefined): DoudCampusCheckoutPlan | null {
  return DOUD_CAMPUS_STUDENT_CHECKOUTS.find((plan) => plan.id === id) ?? null;
}

/** End of a waived campus seat. Same length as the paid plan, with no Stripe renewal. */
export function doudCampusWaiveEndsAt(planId: DoudCampusCheckoutId, from: Date = new Date()): string {
  const plan = doudCampusCheckoutPlan(planId);
  if (!plan) throw new Error("invalid_campus_plan");
  const end = new Date(from.getTime());
  if (plan.interval === "year") {
    end.setUTCFullYear(end.getUTCFullYear() + plan.intervalCount);
  } else {
    end.setUTCMonth(end.getUTCMonth() + plan.intervalCount);
  }
  return end.toISOString();
}

/**
 * Student charge only: $11.11 / month, $30 / 3 months, or $120 / year.
 * Not the Esi Pro $22.99 price and not a Pro Beta catalog price.
 */
export function doudCampusSubscriptionPrice(plan: DoudCampusCheckoutPlan): {
  currency: "usd";
  unit_amount: number;
  recurring: { interval: "month" | "year"; interval_count: number };
  tax_behavior: "inclusive";
} {
  const expected =
    plan.cents === 1111
      ? { interval: "month" as const, interval_count: 1 }
      : plan.cents === 3000
        ? { interval: "month" as const, interval_count: 3 }
        : plan.cents === 12000
          ? { interval: "year" as const, interval_count: 1 }
          : null;
  if (!expected || plan.interval !== expected.interval || plan.intervalCount !== expected.interval_count) {
    throw new Error("campus_amount_mismatch");
  }
  return {
    currency: "usd",
    unit_amount: plan.cents,
    recurring: expected,
    tax_behavior: "inclusive",
  };
}

export function doudCampusCheckoutForCents(cents: number): DoudCampusCheckoutPlan | null {
  return DOUD_CAMPUS_STUDENT_CHECKOUTS.find((plan) => plan.cents === cents) ?? null;
}

export const DOUD_CAMPUS_COHORT_MIN = 14;
export const DOUD_CAMPUS_COHORT_MAX = 20;

const LEVEL_IDS = new Set<string>(DOUD_CAMPUS_LEVELS.map((item) => item.id));
const DAY_IDS = new Set<string>(DOUD_CAMPUS_DAY_PAIRS.map((item) => item.id));
const TIME_IDS = new Set<string>(DOUD_CAMPUS_TIMES.map((item) => item.id));
const SLOT_IDS = new Set<string>(DOUD_CAMPUS_SLOTS.map((item) => item.id));
const AI_IDS = new Set<string>(DOUD_CAMPUS_AI_TOOLS.map((item) => item.id));
const CAD_IDS = new Set<string>(BETA_CAD_SOFTWARES.map((item) => item.id));
const VERSION_IDS = new Set<string>(BETA_VERSIONING_TOOLS.map((item) => item.id));

export function isDoudCampusLevel(value: string): value is DoudCampusLevel {
  return LEVEL_IDS.has(value);
}

export function isDoudCampusDayPair(value: string): value is DoudCampusDayPair {
  return DAY_IDS.has(value);
}

export function isDoudCampusTime(value: string): value is DoudCampusTimeOfDay {
  return TIME_IDS.has(value);
}

export function isDoudCampusSlot(value: string): value is DoudCampusSlotId {
  return SLOT_IDS.has(value);
}

/** Keep first-seen order. Duplicates and unknown ids are dropped. */
export function sanitizeTimeRanks(raw: unknown): DoudCampusSlotId[] {
  if (!Array.isArray(raw)) return [];
  const out: DoudCampusSlotId[] = [];
  for (const item of raw) {
    const id = String(item ?? "").trim();
    if (!isDoudCampusSlot(id) || out.includes(id)) continue;
    out.push(id);
  }
  return out;
}

export function slotById(id: string) {
  return DOUD_CAMPUS_SLOTS.find((item) => item.id === id) ?? null;
}

export function sanitizeIdList(raw: unknown, allowed: Set<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const id = String(item ?? "").trim();
    if (!allowed.has(id) || out.includes(id)) continue;
    out.push(id);
  }
  return out;
}

export function sanitizeCadIds(raw: unknown): string[] {
  return sanitizeIdList(raw, CAD_IDS);
}

export function sanitizeVersionIds(raw: unknown): string[] {
  return sanitizeIdList(raw, VERSION_IDS);
}

export function sanitizeAiIds(raw: unknown): string[] {
  const ids = sanitizeIdList(raw, AI_IDS);
  if (ids.includes("none") && ids.length > 1) return ["none"];
  return ids;
}

export function cleanHandle(raw: unknown): string {
  let value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    if (/^https?:\/\//i.test(value)) {
      const url = new URL(value);
      value = url.pathname.split("/").filter(Boolean)[0] ?? "";
    }
  } catch {
    value = String(raw ?? "").trim();
  }
  value = value.replace(
    /^(?:www\.)?(?:instagram\.com|instagr\.am|x\.com|twitter\.com|tiktok\.com)\//i,
    "",
  );
  value = value.replace(/^@+/, "");
  value = value.split(/[/?#\s]/)[0] ?? "";
  return value.slice(0, 80);
}

export function labelForDayPair(id: string): string {
  return DOUD_CAMPUS_DAY_PAIRS.find((item) => item.id === id)?.label ?? id;
}

export function labelForTime(id: string): string {
  const match = DOUD_CAMPUS_TIMES.find((item) => item.id === id);
  if (match) return `${match.band}, ${match.label}`;
  if (id === "morning" || id === "afternoon" || id === "evening") {
    return id.slice(0, 1).toUpperCase() + id.slice(1);
  }
  return id;
}

export function labelForSlot(id: string): string {
  const match = slotById(id);
  return match ? `${match.label}, ${match.hours}` : id;
}

export function labelForLevel(id: string): string {
  return DOUD_CAMPUS_LEVELS.find((item) => item.id === id)?.label ?? id;
}

/**
 * How many 14-20 cohorts a pool can open.
 * A remainder under 14 stays unassigned.
 */
export function planCohorts(
  count: number,
  min = DOUD_CAMPUS_COHORT_MIN,
  max = DOUD_CAMPUS_COHORT_MAX,
): { cohorts: number; leftover: number } {
  if (!Number.isFinite(count) || count < min) {
    return { cohorts: 0, leftover: Math.max(0, Math.floor(count) || 0) };
  }
  let remaining = Math.floor(count);
  let cohorts = 0;
  while (remaining >= min) {
    if (remaining <= max) {
      cohorts += 1;
      remaining = 0;
      break;
    }
    const afterMax = remaining - max;
    if (afterMax === 0 || afterMax >= min) {
      cohorts += 1;
      remaining = afterMax;
      continue;
    }
    const shrunk = remaining - min;
    if (shrunk >= min && shrunk <= max) {
      cohorts += 2;
      remaining = 0;
      break;
    }
    cohorts += 1;
    remaining = afterMax;
    break;
  }
  return { cohorts, leftover: remaining };
}
