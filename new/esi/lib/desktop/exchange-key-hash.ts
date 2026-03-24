import crypto from "node:crypto";

/**
 * Normalizes the desktop exchange key hash the same way as
 * `app/api/desktop/auth/start` (64-char hex lowercased, or sha256 of string).
 */
export function normalizeDesktopExchangeKeyHash(input: string): string {
  const s = String(input).trim();
  if (s.length === 64 && /^[a-f0-9]{64}$/i.test(s)) {
    return s.toLowerCase();
  }
  return crypto.createHash("sha256").update(s, "utf8").digest("hex");
}
