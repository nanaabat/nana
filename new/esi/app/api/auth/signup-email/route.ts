import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { authReturnOrigin } from "@/lib/auth/canonical-web-origin";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { AUTH_INTENT_COOKIE } from "@/lib/auth/auth-intent";
import {
  OAUTH_FLOW_COOKIE,
  OAUTH_FLOW_MAX_AGE_SECONDS,
  applyGoTrueSessionCookies,
  createPkcePair,
  gotrueSignUpEmail,
  isGoTruePublicConfigured,
  sealOAuthFlow,
} from "@/lib/auth/gotrue-oauth-flow";
import { isDoudDeployment } from "@/lib/config/doud-domain-env";
import { ensureDoudWaitlist } from "@/lib/doud-waitlist/membership";
import { ensureProfileForUser } from "@/lib/db/profiles";
import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
import { isWelcomeOnboardingNext, MARKETING_FREE_SIGNUP_NEXT } from "@/lib/nav/marketing-signup";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";

export async function POST(request: Request) {
  if (!isGoTruePublicConfigured()) {
    return NextResponse.json({ error: "Auth is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rec = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const email =
    typeof rec.email === "string" ? rec.email.trim().toLowerCase() : "";
  const password = typeof rec.password === "string" ? rec.password : "";
  const next = sanitizeLoginNext(typeof rec.next === "string" ? rec.next : null) ?? "/explore";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 },
    );
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "auth-signup-email",
      ipMaxPerMinute: 8,
      emailMaxPerMinute: 4,
    })
  ) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const origin = authReturnOrigin(request);
  const hostHeader = new URL(origin).host;
  const doud = isDoudDeployment();
  const welcomeNext = isWelcomeOnboardingNext(next) ? next : MARKETING_FREE_SIGNUP_NEXT;
  const pkce = doud ? createPkcePair() : null;
  const flow = pkce
    ? sealOAuthFlow({ verifier: pkce.verifier, intent: "signup", next: welcomeNext })
    : null;
  const redirectTo = buildAuthCallbackUrl(origin, "signup", flow);

  const { session, user, needsEmail, error } = await gotrueSignUpEmail({
    email,
    password,
    redirectTo,
    challenge: pkce?.challenge,
  });
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }

  if (doud && user?.id) {
    await ensureProfileForUser({
      id: user.id,
      email: user.email || email,
      aud: "authenticated",
      app_metadata: {},
      user_metadata: {},
      created_at: new Date().toISOString(),
    } as User).catch(() => undefined);
    await ensureDoudWaitlist({ id: user.id, email: user.email || email }).catch(() => undefined);
  }

  const response = NextResponse.json({
    ok: true,
    next: doud ? welcomeNext : next,
    needsEmail,
  });
  if (session) {
    applyGoTrueSessionCookies(
      response,
      session,
      hostHeader.split(":")[0] || null,
    );
  }
  if (doud && flow) {
    const secure = origin.startsWith("https:");
    response.cookies.set(OAUTH_FLOW_COOKIE, flow, {
      path: "/",
      maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
      sameSite: "lax",
      httpOnly: true,
      secure,
    });
    response.cookies.set(AUTH_INTENT_COOKIE, "signup", {
      path: "/",
      maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
      sameSite: "lax",
      httpOnly: true,
      secure,
    });
  }
  return response;
}
