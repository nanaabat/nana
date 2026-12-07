import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
/**
 * Website Google / email sign-in without a browser PKCE cookie.
 *
 * Cursor's web login works on Safari because the one-time verifier lives on
 * the server (and in the callback URL), not in a tab cookie that iPhone
 * Google extra-tabs drop. Same idea here against AWS GoTrue.
 */

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { parseAuthIntent, type AuthIntent } from "@/lib/auth/auth-intent-shared";
import {
  gotrueAnonKey,
  gotruePublicUrl,
  parseGoTrueTokenSession,
  type GoTrueTokenSession,
} from "@/lib/auth/gotrue-session-cookies";

export {
  applyGoTrueSessionCookies,
  encodeGoTrueSessionCookieParts,
  gotrueAnonKey,
  gotruePublicUrl,
  gotrueSessionCookieName,
  isGoTruePublicConfigured,
  parseGoTrueTokenSession,
  type GoTrueTokenSession,
} from "@/lib/auth/gotrue-session-cookies";

export const OAUTH_FLOW_COOKIE = "esi_oauth_flow";
export const OAUTH_FLOW_MAX_AGE_SECONDS = 15 * 60;

export type PkcePair = {
  verifier: string;
  challenge: string;
};

export type SealedOAuthFlow = {
  verifier: string;
  intent: AuthIntent;
  next?: string | null;
};

function flowSecret(): string {
  return (
    String(process.env.GOTRUE_JWT_SECRET || "").trim() ||
    String(process.env.JWT_SECRET || "").trim() ||
    String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim() ||
    "esi-oauth-flow-dev"
  );
}

function aesKey(): Buffer {
  return createHash("sha256").update(flowSecret()).digest();
}

export function createPkcePair(): PkcePair {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function sealOAuthFlow(flow: SealedOAuthFlow, now = Date.now()): string {
  const payload = JSON.stringify({
    v: flow.verifier,
    i: flow.intent,
    n: sanitizeLoginNext(flow.next),
    e: now + OAUTH_FLOW_MAX_AGE_SECONDS * 1000,
  });
  const key = aesKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function unsealOAuthFlow(
  raw: string | null | undefined,
  now = Date.now(),
): SealedOAuthFlow | null {
  const token = raw?.trim();
  if (!token) return null;
  try {
    const buf = Buffer.from(token, "base64url");
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const encrypted = buf.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", aesKey(), iv);
    decipher.setAuthTag(tag);
    const json = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
      "utf8",
    );
    const parsed = JSON.parse(json) as { v?: unknown; i?: unknown; n?: unknown; e?: unknown };
    if (typeof parsed.v !== "string" || parsed.v.length < 16) return null;
    const intent = parseAuthIntent(typeof parsed.i === "string" ? parsed.i : null);
    if (!intent) return null;
    const exp = typeof parsed.e === "number" ? parsed.e : 0;
    if (!Number.isFinite(exp) || exp < now) return null;
    return { verifier: parsed.v, intent, next: sanitizeLoginNext(typeof parsed.n === "string" ? parsed.n : null) };
  } catch {
    return null;
  }
}

export function buildGoogleAuthorizeUrl(input: {
  origin: string;
  intent: AuthIntent;
  flow: string;
  challenge: string;
}): string {
  const redirectTo = buildAuthCallbackUrl(input.origin, input.intent, input.flow);
  const url = new URL(`${gotruePublicUrl()}/auth/v1/authorize`);
  url.searchParams.set("provider", "google");
  url.searchParams.set("redirect_to", redirectTo);
  url.searchParams.set("code_challenge", input.challenge);
  url.searchParams.set("code_challenge_method", "s256");
  return url.toString();
}

function gotrueHeaders(): HeadersInit {
  const key = gotrueAnonKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

function readGoTrueError(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const rec = body as Record<string, unknown>;
  for (const key of ["error_description", "msg", "message", "error"]) {
    const value = rec[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return fallback;
}

async function postGoTrue(
  path: string,
  body: Record<string, unknown>,
  extraHeaders?: HeadersInit,
): Promise<{ ok: boolean; status: number; json: unknown }> {
  const res = await fetch(`${gotruePublicUrl()}${path}`, {
    method: "POST",
    headers: { ...gotrueHeaders(), ...(extraHeaders ?? {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

export async function exchangePkceCode(
  code: string,
  verifier: string,
): Promise<{ session: GoTrueTokenSession | null; error: string | null }> {
  const { ok, json } = await postGoTrue("/auth/v1/token?grant_type=pkce", {
    auth_code: code,
    code_verifier: verifier,
  });
  if (!ok) {
    return { session: null, error: readGoTrueError(json, "Sign-in expired.") };
  }
  const session = parseGoTrueTokenSession(json);
  return {
    session,
    error: session ? null : "Sign-in did not return a session.",
  };
}

export async function gotruePasswordGrant(
  email: string,
  password: string,
): Promise<{ session: GoTrueTokenSession | null; error: string | null }> {
  const { ok, json } = await postGoTrue("/auth/v1/token?grant_type=password", {
    email,
    password,
  });
  if (!ok) {
    return { session: null, error: readGoTrueError(json, "Could not sign in.") };
  }
  const session = parseGoTrueTokenSession(json);
  return {
    session,
    error: session ? null : "Sign-in did not return a session.",
  };
}

function readSignupIdentity(json: unknown): { id: string; email: string } | null {
  if (!json || typeof json !== "object") return null;
  const rec = json as Record<string, unknown>;
  const nested =
    rec.user && typeof rec.user === "object" ? (rec.user as Record<string, unknown>) : rec;
  const id = typeof nested.id === "string" ? nested.id.trim() : "";
  const email = typeof nested.email === "string" ? nested.email.trim().toLowerCase() : "";
  if (!id) return null;
  return { id, email };
}

export async function gotrueSignUpEmail(input: {
  email: string;
  password: string;
  redirectTo: string;
  /**
   * When set, GoTrue stores a PKCE flow and the confirm link returns ?code=
   * instead of #access_token. Omit it to keep the Esi implicit confirm link.
   */
  challenge?: string;
}): Promise<{
  session: GoTrueTokenSession | null;
  user: { id: string; email: string } | null;
  needsEmail: boolean;
  error: string | null;
}> {
  const body: Record<string, unknown> = {
    email: input.email,
    password: input.password,
  };
  if (input.challenge) {
    body.code_challenge = input.challenge;
    body.code_challenge_method = "s256";
  }
  const { ok, json } = await postGoTrue("/auth/v1/signup", body, {
    redirect_to: input.redirectTo,
  });
  if (!ok) {
    return {
      session: null,
      user: null,
      needsEmail: false,
      error: readGoTrueError(json, "Could not sign up."),
    };
  }
  const session = parseGoTrueTokenSession(json);
  const identity = readSignupIdentity(json);
  const user =
    session?.user?.id
      ? { id: session.user.id, email: (session.user.email ?? identity?.email ?? input.email).toLowerCase() }
      : identity;
  return { session, user, needsEmail: !session, error: null };
}

export async function gotrueRequestEmailOtp(input: {
  email: string;
  createUser: boolean;
  redirectTo: string;
  challenge: string;
}): Promise<{ error: string | null }> {
  const { ok, json } = await postGoTrue(
    "/auth/v1/otp",
    {
      email: input.email,
      create_user: input.createUser,
      code_challenge: input.challenge,
      code_challenge_method: "s256",
    },
    { redirect_to: input.redirectTo },
  );
  if (!ok) {
    return { error: readGoTrueError(json, "Could not send email.") };
  }
  return { error: null };
}
