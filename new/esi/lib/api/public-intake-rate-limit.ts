import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";

/** Shared IP + optional email rate limit for public intake / scheduling writes. */
export function assertPublicIntakeRateLimit(input: {
  request: Request;
  email?: string | null;
  kind: string;
  ipMaxPerMinute?: number;
  emailMaxPerMinute?: number;
}): boolean {
  const ip = clientIpKey(input.request);
  if (!checkLandingRateLimit(`${input.kind}:ip:${ip}`, input.ipMaxPerMinute ?? 12)) {
    return false;
  }
  const email = input.email?.trim().toLowerCase();
  if (email) {
    if (
      !checkLandingRateLimit(
        `${input.kind}:email:${email}`,
        input.emailMaxPerMinute ?? 6,
      )
    ) {
      return false;
    }
  }
  return true;
}
