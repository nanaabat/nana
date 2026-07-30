import { createHash, randomUUID } from "crypto";
import { env } from "@/config/env";

/** Issue Care emailed report links — short window; reusable within TTL for multi-report. */
export const FORM_TOKEN_TTL_SEC = 60 * 60 * 12; // 12 hours

/** Careers interview book links — short window; consumed after successful book. */
export const CAREERS_BOOK_TTL_SEC = 60 * 60 * 12; // 12 hours

/** Beta test-station done links — short window; consumed after successful submit. */
export const TEST_STATION_TOKEN_TTL_SEC = 60 * 60 * 12; // 12 hours

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function newBearerJti(): string {
  return randomUUID().replace(/-/g, "");
}

/** Prefer dedicated form secret; never fall back to service-role key material. */
export function bearerHmacSecret(): string | null {
  const s =
    env.ESI_ISSUE_FORM_SECRET?.trim() || env.ESI_CRON_SECRET?.trim() || "";
  return s || null;
}
