import { env } from "@/config/env";

export function parseAdminEmails(): string[] {
  const raw = env.ESI_ADMIN_EMAILS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return parseAdminEmails().includes(email.trim().toLowerCase());
}

/**
 * Recipients for every inbound application / sales / waitlist notify.
 * Uses ESI_ADMIN_EMAILS only (no hardcoded public inbox).
 * Optional extras (e.g. support@) are merged and deduped.
 */
export function getApplicationNotifyRecipients(extra: string[] = []): string[] {
  const set = new Set<string>(parseAdminEmails());
  for (const email of extra) {
    const normalized = email.trim().toLowerCase();
    if (normalized) set.add(normalized);
  }
  return [...set];
}

/** First ESI_ADMIN_EMAILS entry — sole recipient for noisy ops pages (OOO Core). */
export function getPrimaryAdminEmail(): string | null {
  return parseAdminEmails()[0] ?? null;
}
