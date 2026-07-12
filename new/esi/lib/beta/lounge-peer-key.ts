import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/config/env";

/** Opaque lounge peer id — never reverseable without server secret. */
export function loungePeerKey(email: string): string {
  const secret =
    env.ESI_ISSUE_FORM_SECRET?.trim() ||
    env.ESI_CRON_SECRET?.trim() ||
    env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "esi-lounge-peer-dev";
  return createHmac("sha256", secret)
    .update(`lounge-peer:${email.trim().toLowerCase()}`)
    .digest("hex")
    .slice(0, 32);
}

export function loungePeerKeysEqual(a: string, b: string): boolean {
  try {
    const left = Buffer.from(a.trim().toLowerCase());
    const right = Buffer.from(b.trim().toLowerCase());
    return left.length === right.length && timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function resolveLoungePeerKey(
  peerKey: string,
  candidates: string[],
): string | null {
  const want = peerKey.trim().toLowerCase();
  if (!want) return null;
  for (const email of candidates) {
    if (loungePeerKeysEqual(loungePeerKey(email), want)) {
      return email.trim().toLowerCase();
    }
  }
  return null;
}
