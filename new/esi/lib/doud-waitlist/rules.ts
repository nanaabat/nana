/** Doud waitlist rules that do not touch the database. */

export type DoudWaitlistStatus = "waitlisted" | "approved";

const TO_WAITLIST = [
  "/signup",
  "/begin",
  "/choose-plan",
  "/beta-lounge",
  "/welcome",
  "/beta",
  "/join-beta",
  "/beta-leads",
  "/become-a-doud",
  "/take-back-your-time",
  "/pricing",
  "/join",
];

const TO_HOME = [
  "/explore",
  "/download",
  "/docs",
  "/changelog",
  "/product",
  "/echo",
  "/get-ooo",
  "/vault",
  "/desk",
];

const GATED = [
  "/explore",
  "/workspace",
  "/dashboard",
  "/studio",
  "/projects",
  "/activity",
  "/account",
  "/billing",
  "/settings",
  "/admin",
];

function barePath(pathname: string): string {
  const path = pathname.split("?")[0]?.split("#")[0] ?? "/";
  const trimmed = path.replace(/\/+$/, "");
  return trimmed || "/";
}

function matches(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/** Same retired-path redirects Esi has in the marketing config. */
export function esiRetiredRedirectPath(pathname: string): string | null {
  const path = barePath(pathname);
  if (matches(path, TO_WAITLIST)) return "/waitlist";
  if (matches(path, TO_HOME)) return "/";
  return null;
}

/** Doud keeps the waitlist status page and the app people are approved into. */
export function doudRetiredRedirectPath(pathname: string): string | null {
  const path = barePath(pathname);
  if (path === "/welcome" || path.startsWith("/welcome/")) return null;
  if (path === "/explore" || path.startsWith("/explore/")) return null;
  return esiRetiredRedirectPath(pathname);
}

/** Signed-in app surfaces a waitlisted Doud account cannot open. */
export function doudAppGatePath(pathname: string): boolean {
  return matches(barePath(pathname), GATED);
}

/**
 * /explore sends unfinished II.I profiles to /welcome. On Doud that page is the
 * waitlist status, and its Continue link is /explore, so an approved account
 * must stay on the feed. A status that cannot be read stays open too.
 */
export function doudExploreOnboardingRedirect(input: {
  doud: boolean;
  needsOnboarding: boolean;
  status: DoudWaitlistStatus | "unknown" | null;
}): "/welcome?next=/explore" | "/welcome" | null {
  if (!input.needsOnboarding) return null;
  if (!input.doud) return "/welcome?next=/explore";
  if (input.status === "approved" || input.status === "unknown") return null;
  return "/welcome";
}

export function isGoogleConsumerEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return domain === "gmail.com" || domain === "googlemail.com";
}

export function waitlistJoinedAt(existingCreatedAt: string | null, now: Date): string {
  if (existingCreatedAt && !Number.isNaN(Date.parse(existingCreatedAt))) return existingCreatedAt;
  return now.toISOString();
}

export function parseDoudWaitlistStatus(value: unknown): DoudWaitlistStatus | null {
  return value === "waitlisted" || value === "approved" ? value : null;
}

/** Personal label. Not a place in line. */
export function formatDoudNumber(value: number | null | undefined): string | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1000) return null;
  return `Doud No. ${value}`;
}

export function parseDoudNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  return formatDoudNumber(number) ? number : null;
}
