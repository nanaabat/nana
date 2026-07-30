import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";

/** Dual IP + email rate limit for Issue Care public writes. */
export function assertIssueCareWriteRateLimit(input: {
  request: Request;
  email?: string | null;
  /** Prefix e.g. issues | checkin | hours */
  kind: string;
  ipMaxPerMinute?: number;
  emailMaxPerMinute?: number;
  /** When true, skip IP bucket (email-only check after identity resolved). */
  emailOnly?: boolean;
}): boolean {
  if (!input.emailOnly) {
    const ip = clientIpKey(input.request);
    const ipOk = checkLandingRateLimit(
      `${input.kind}:ip:${ip}`,
      input.ipMaxPerMinute ?? 20,
    );
    if (!ipOk) return false;
  }
  const email = input.email?.trim().toLowerCase();
  if (email) {
    const emailOk = checkLandingRateLimit(
      `${input.kind}:email:${email}`,
      input.emailMaxPerMinute ?? 10,
    );
    if (!emailOk) return false;
  }
  return true;
}
