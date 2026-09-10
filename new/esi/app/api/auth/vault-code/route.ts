import { after, NextResponse } from "next/server";
import { vaultEmailCodeConfigured, deliverVaultEmailCode, verifyVaultEmailCode } from "@/lib/auth/vault-email-code";
import { applyGoTrueSessionCookies } from "@/lib/auth/gotrue-session-cookies";
import { migrateVaultSessionCookies } from "@/lib/auth/vault-cookie-migration";
import { productLoginDestination, VAULT_HOME_PATH } from "@/lib/auth/vault-entry";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { ensureProfileForUser, getProfileByUserId } from "@/lib/db/profiles";
import { recordLegalAcceptance, clientIpFromRequest, clientUserAgentFromRequest } from "@/lib/db/legal-acceptances";
import { TERMS_OF_SERVICE, PRIVACY_POLICY } from "@/lib/legal/legal-docs";
import { RETURNING_VISITOR_COOKIE, RETURNING_VISITOR_MAX_AGE } from "@/lib/auth/returning-visitor";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  // These endpoints only accept submissions from the same app/browser context.
  if (request.headers.get("origin") !== origin) return json({ error: "Open Vault and try again." }, 403);
  let body: Record<string, unknown>;
  try {
    const value = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) return json({ error: "Invalid request." }, 400);
    body = value;
  } catch { return json({ error: "Invalid request." }, 400); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const signup = body.intent === "signup";
  const verify = body.action === "verify";
  if (!["send", "verify"].includes(String(body.action)) || !["login", "signup"].includes(String(body.intent)) ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (signup && body.acceptedTerms !== true) return json({ error: "Accept the Terms and Privacy Policy to create an account." }, 400);
  if (!assertPublicIntakeRateLimit({ request, email, kind: verify ? "vault-code-verify" : "vault-code-send",
    ipMaxPerMinute: verify ? 20 : 8, emailMaxPerMinute: verify ? 5 : 2 })) {
    return json({ error: "Too many attempts. Wait a minute and try again." }, 429);
  }
  if (!vaultEmailCodeConfigured()) return json({ error: "Email sign-in is temporarily unavailable. Please try again later." }, 503);
  if (!verify) {
    // Equal response for unknown/existing accounts; delivery runs off the response path.
    after(async () => {
      try { await deliverVaultEmailCode(email, signup); }
      catch { console.error("[vault-code] delivery failed"); }
    });
    return json({ ok: true });
  }
  const token = typeof body.code === "string" ? body.code.trim() : "";
  if (!/^\d{6,10}$/.test(token)) return json({ error: "Enter the code from your email." }, 400);
  try {
    const session = await verifyVaultEmailCode(email, token);
    if (!session?.user) return json({ error: "That code is invalid or expired. Try again or request a new code." }, 401);
    const user = session.user;
    const existing = await getProfileByUserId(user.id);
    if (!existing && !signup) return json({ error: "Create your Vault account first, then sign in.", needsSignup: true }, 403);
    if (signup) {
      if (!existing && !await ensureProfileForUser(user)) return json({ error: "Could not finish account setup. Please try again." }, 503);
      for (const doc of [TERMS_OF_SERVICE, PRIVACY_POLICY]) {
        const recorded = await recordLegalAcceptance({
          userId: user.id, email, docSlug: doc.slug, docVersion: doc.version, source: "signup",
          ip: clientIpFromRequest(request), userAgent: clientUserAgentFromRequest(request),
        });
        if (!recorded.ok) return json({ error: "Could not finish account setup. Please request a new code and try again." }, 503);
      }
    }
    const host = new URL(origin).hostname;
    const next = productLoginDestination(host, typeof body.next === "string" ? body.next : null, VAULT_HOME_PATH);
    const response = json({ ok: true, next });
    applyGoTrueSessionCookies(response, session, host);
    response.cookies.set(RETURNING_VISITOR_COOKIE, "1", {
      path: "/", maxAge: RETURNING_VISITOR_MAX_AGE, sameSite: "lax", secure: origin.startsWith("https:"), httpOnly: true,
    });
    // Session is set on this app's response, never handed back via Safari.
    return migrateVaultSessionCookies(response, host, request.headers.get("cookie"));
  } catch {
    return json({ error: "Sign-in is temporarily unavailable. Please request a new code and try again." }, 503);
  }
}
