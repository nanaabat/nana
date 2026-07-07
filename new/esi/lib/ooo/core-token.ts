/**
 * Mint short-lived HMAC tokens for the hosted OOO Core.
 * Format: v1.<exp_unix>.<subject>.<base64url_nopad(hmac_sha256(secret, "v1.<exp>.<subject>"))>
 * The Core verifies these when OOO_CORE_AUTH_SECRET is set (same secret both sides).
 * Only minted for users who already passed the subscription gate, so cancelling
 * a subscription stops Core access as soon as the last token expires.
 */

import { createHmac } from "node:crypto";
import { env } from "@/config/env";

export const CORE_TOKEN_TTL_SECONDS = 6 * 60 * 60;

export function mintOooCoreToken(subject: string): string | null {
  const secret = env.OOO_CORE_AUTH_SECRET?.trim();
  if (!secret) return null;

  const exp = Math.floor(Date.now() / 1000) + CORE_TOKEN_TTL_SECONDS;
  const msg = `v1.${exp}.${subject}`;
  const sig = createHmac("sha256", secret).update(msg).digest("base64url");
  return `${msg}.${sig}`;
}
