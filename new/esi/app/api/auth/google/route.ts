import { productLoginDestination } from "@/lib/auth/vault-entry";
import { NextResponse } from "next/server";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import { parseAuthIntent } from "@/lib/auth/auth-intent-shared";
import { AUTH_INTENT_COOKIE } from "@/lib/auth/auth-intent-shared";
import { LOGIN_NEXT_COOKIE, readLoginNextCookie } from "@/lib/auth/login-next-cookie";
import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
import {
  OAUTH_FLOW_COOKIE,
  OAUTH_FLOW_MAX_AGE_SECONDS,
  buildGoogleAuthorizeUrl,
  createPkcePair,
  isGoTruePublicConfigured,
  sealOAuthFlow,
} from "@/lib/auth/gotrue-oauth-flow";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";

export const dynamic = "force-dynamic";

/**
 * Cursor-style website Google start: full-page GET, PKCE minted on the server.
 * Safari never holds the verifier in a tab cookie.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = canonicalWebOrigin(requestUrl.origin);
  const loginError = new URL("/login?error=auth", origin);

  if (!isGoTruePublicConfigured()) {
    return NextResponse.redirect(loginError);
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "auth-google-start",
      ipMaxPerMinute: 20,
    })
  ) {
    loginError.searchParams.set("error", "auth");
    return NextResponse.redirect(loginError);
  }

  const intent = parseAuthIntent(requestUrl.searchParams.get("intent")) ?? "login";
  const next = sanitizeLoginNext(requestUrl.searchParams.get("next")) ?? await readLoginNextCookie();
  const { verifier, challenge } = createPkcePair();
  const flow = sealOAuthFlow({ verifier, intent, next: productLoginDestination(new URL(origin).hostname, next) });
  const authorize = buildGoogleAuthorizeUrl({
    origin,
    intent,
    flow,
    challenge,
  });

  const response = NextResponse.redirect(authorize);
  response.headers.set("Cache-Control", "no-store");
  const secure = origin.startsWith("https:");
  response.cookies.set(OAUTH_FLOW_COOKIE, flow, {
    path: "/",
    maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
    sameSite: "lax",
    httpOnly: true,
    secure,
  });
  response.cookies.set(AUTH_INTENT_COOKIE, intent, {
    path: "/",
    maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
    sameSite: "lax",
    httpOnly: true,
    secure,
  });
  if (next) {
    response.cookies.set(LOGIN_NEXT_COOKIE, encodeURIComponent(next), {
      path: "/",
      maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
      sameSite: "lax",
      httpOnly: true,
      secure,
    });
  }
  return response;
}
