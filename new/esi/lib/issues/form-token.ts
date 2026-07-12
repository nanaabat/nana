import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/config/env";

const FORM_TOKEN_TTL_SEC = 60 * 60 * 72; // 72 hours

export type IssueFormTokenPayload = {
  email: string;
  betaRequestId?: string | null;
  day?: string | null;
  exp: number;
};

function formSecret(): string | null {
  // Prefer dedicated form secret; allow cron secret as secondary. Never fall back
  // to service-role key material.
  const s =
    env.ESI_ISSUE_FORM_SECRET?.trim() || env.ESI_CRON_SECRET?.trim() || "";
  return s || null;
}

function b64url(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  return b.toString("base64url");
}

function sign(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createIssueFormToken(input: {
  email: string;
  betaRequestId?: string | null;
  day?: string | null;
  ttlSec?: number;
}): string | null {
  const secret = formSecret();
  if (!secret) return null;
  const payload: IssueFormTokenPayload = {
    email: input.email.trim().toLowerCase(),
    betaRequestId: input.betaRequestId ?? null,
    day: input.day ?? null,
    exp: Math.floor(Date.now() / 1000) + (input.ttlSec ?? FORM_TOKEN_TTL_SEC),
  };
  const payloadB64 = b64url(JSON.stringify(payload));
  const sig = sign(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verifyIssueFormToken(token: string): IssueFormTokenPayload | null {
  const secret = formSecret();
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
    ) as IssueFormTokenPayload;
    if (!payload.email || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      email: payload.email.trim().toLowerCase(),
      betaRequestId: payload.betaRequestId ?? null,
      day: payload.day ?? null,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function issueReportFormUrl(input: {
  email: string;
  betaRequestId?: string | null;
  day?: string | null;
  source?: string;
}): string {
  const base = (env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "");
  const token = createIssueFormToken({
    email: input.email,
    betaRequestId: input.betaRequestId,
    day: input.day,
  });
  const q = new URLSearchParams();
  if (token) q.set("t", token);
  if (input.source) q.set("source", input.source);
  return `${base}/report?${q.toString()}`;
}

export function issueCheckinFormUrl(input: {
  email: string;
  betaRequestId?: string | null;
  weekStart: string;
}): string {
  const base = (env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "");
  const token = createIssueFormToken({
    email: input.email,
    betaRequestId: input.betaRequestId,
    day: input.weekStart,
  });
  const q = new URLSearchParams();
  if (token) q.set("t", token);
  q.set("week", input.weekStart);
  return `${base}/report/checkin?${q.toString()}`;
}

export function verifyCronSecret(request: Request): boolean {
  const secret =
    env.ESI_CRON_SECRET?.trim() || process.env.CRON_SECRET?.trim() || "";
  if (!secret) return false;
  const auth = request.headers.get("authorization")?.trim() ?? "";
  const bearer = auth.toLowerCase().startsWith("bearer ")
    ? auth.slice(7).trim()
    : "";
  const header = request.headers.get("x-cron-secret")?.trim() ?? "";
  const got = bearer || header;
  if (!got) return false;
  try {
    const a = Buffer.from(got);
    const b = Buffer.from(secret);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function issuePromptsEnabled(): boolean {
  if (env.ESI_ISSUE_PROMPTS_ENABLED?.trim() !== "1") return false;
  // Preview deployments share production Supabase — never send from them.
  if (process.env.VERCEL_ENV === "preview") return false;
  if (process.env.VERCEL_ENV === "production") return true;
  // Local / non-Vercel: only when APP_URL is production.
  const appUrl = (env.NEXT_PUBLIC_APP_URL || "").trim().toLowerCase();
  try {
    const host = new URL(appUrl).hostname;
    return host === "tryesi.com" || host === "www.tryesi.com";
  } catch {
    return false;
  }
}
