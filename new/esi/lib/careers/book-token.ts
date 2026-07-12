import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/config/env";

const CAREERS_BOOK_TTL_SEC = 60 * 60 * 24 * 14; // 14 days

export type CareersBookTokenPayload = {
  applicationId: string;
  email: string;
  exp: number;
};

function bookSecret(): string | null {
  const s =
    env.ESI_ISSUE_FORM_SECRET?.trim() ||
    env.ESI_CRON_SECRET?.trim() ||
    "";
  return s || null;
}

function b64url(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  return b.toString("base64url");
}

function sign(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(`careers-book:${payloadB64}`).digest("base64url");
}

export function createCareersBookToken(input: {
  applicationId: string;
  email: string;
  ttlSec?: number;
}): string | null {
  const secret = bookSecret();
  if (!secret) return null;
  const payload: CareersBookTokenPayload = {
    applicationId: input.applicationId.trim(),
    email: input.email.trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + (input.ttlSec ?? CAREERS_BOOK_TTL_SEC),
  };
  const payloadB64 = b64url(JSON.stringify(payload));
  return `${payloadB64}.${sign(payloadB64, secret)}`;
}

export function verifyCareersBookToken(token: string): CareersBookTokenPayload | null {
  const secret = bookSecret();
  if (!secret || !token.includes(".")) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;
  const expected = sign(payloadB64, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as CareersBookTokenPayload;
    if (!payload.applicationId || !payload.email || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      applicationId: payload.applicationId.trim(),
      email: payload.email.trim().toLowerCase(),
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
