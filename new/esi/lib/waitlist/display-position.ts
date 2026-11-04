/**
 * User-facing waitlist queue numbers only. They are a marketing countdown from
 * WAITLIST_MARKETING_QUEUE_BASE, not a claim about total users or company size.
 * Real signup order (ordinal) lives in the DB and admin console.
 */
export const WAITLIST_MARKETING_QUEUE_BASE = 30_000_000_000;

/** Map 1-based signup ordinal to the public queue number (first signup ≈ 30B). */
export function waitlistDisplayPosition(ordinal: number): number {
  const safe = Math.max(1, Math.floor(ordinal));
  return WAITLIST_MARKETING_QUEUE_BASE - (safe - 1);
}

export function formatWaitlistDisplayPosition(displayPosition: number): string {
  return Math.floor(displayPosition).toLocaleString("en-US");
}
