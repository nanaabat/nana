import { BETA_CAD_SOFTWARES, BETA_VERSIONING_TOOLS } from "@/lib/beta/design-tools";

/** Student .edu addresses only. The domain must end in .edu. */
export function isEduEmail(raw: string): boolean {
  const email = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.edu$/.test(email);
}

const EMAIL_SUFFIXES = new Set(["com", "org", "net", "co", "io", "me", "uk", "ca", "us"]);

/**
 * They type the school address. We add .edu.
 * you@mtholyoke and you@mtholyoke.edu both become you@mtholyoke.edu.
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
  version: "2026-09-28",
  lastUpdated: "September 28, 2026",
} as const;

export const DOUD_CAMPUS_PRIVACY = {
  slug: "doud-campus-privacy",
  href: "/legal/doud-campus-privacy",
  title: "Doud Campus Privacy",
  version: "2026-09-28",
  lastUpdated: "September 28, 2026",
} as const;

export const DOUD_CAMPUS_SUPPORT_EMAIL = "admin@tryesi.com";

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
