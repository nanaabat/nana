/** Public queue countdown anchor (first signup with zero jitter ≈ this value). */
export const WAITLIST_MARKETING_QUEUE_BASE = 30_000_000_000;

/** Stable per-signup wobble so numbers are not perfectly sequential. */
export const WAITLIST_DISPLAY_JITTER_MAX = 9_999;

function waitlistStableHash(input: string): number {
  let h = 2_166_136_261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 1_677_761_9);
  }
  return h >>> 0;
}

export type WaitlistDisplayPositionInput = {
  /** Real 1-based signup order (admin `queue_ordinal`). */
  ordinal: number;
  email: string;
  tier: string;
};

/**
 * Public queue number: 30_000_000_000 - (queue_ordinal - 1) minus stable jitter
 * from hash(email|tier) mod 9_999 (same signup keeps the same number on refresh).
 */
export function waitlistDisplayPosition(input: WaitlistDisplayPositionInput): number {
  const safeOrdinal = Math.max(1, Math.floor(input.ordinal));
  const core = WAITLIST_MARKETING_QUEUE_BASE - (safeOrdinal - 1);
  const key = `${input.email.trim().toLowerCase()}|${input.tier.trim().toLowerCase()}`;
  const jitter = waitlistStableHash(key) % WAITLIST_DISPLAY_JITTER_MAX;
  return core - jitter;
}

export function formatWaitlistDisplayPosition(displayPosition: number): string {
  return Math.floor(displayPosition).toLocaleString("en-US");
}

/** Parse public waitlist API payload (`display_number` preferred). */
export function waitlistDisplayNumberFromPayload(data: Record<string, unknown>): number | null {
  const raw = data.display_number ?? data.position;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
}
