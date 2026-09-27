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
  { id: "morning", label: "Morning", hours: "9:00-11:00 ET" },
  { id: "afternoon", label: "Afternoon", hours: "1:00-3:00 ET" },
  { id: "evening", label: "Evening", hours: "6:00-8:00 ET" },
] as const;

export type DoudCampusTimeOfDay = (typeof DOUD_CAMPUS_TIMES)[number]["id"];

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
  title: "Doud Campus Beta Terms",
  version: "2026-09-27",
  lastUpdated: "September 27, 2026",
} as const;

export const DOUD_CAMPUS_COHORT_MIN = 14;
export const DOUD_CAMPUS_COHORT_MAX = 20;

const LEVEL_IDS = new Set<string>(DOUD_CAMPUS_LEVELS.map((item) => item.id));
const DAY_IDS = new Set<string>(DOUD_CAMPUS_DAY_PAIRS.map((item) => item.id));
const TIME_IDS = new Set<string>(DOUD_CAMPUS_TIMES.map((item) => item.id));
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
  return String(raw ?? "")
    .trim()
    .replace(/^@+/, "")
    .slice(0, 80);
}

export function labelForDayPair(id: string): string {
  return DOUD_CAMPUS_DAY_PAIRS.find((item) => item.id === id)?.label ?? id;
}

export function labelForTime(id: string): string {
  const match = DOUD_CAMPUS_TIMES.find((item) => item.id === id);
  return match ? `${match.label} (${match.hours})` : id;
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
