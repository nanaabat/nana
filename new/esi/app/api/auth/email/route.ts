import { readLoginNextCookie } from "@/lib/auth/login-next-cookie";
import { productLoginDestination } from "@/lib/auth/vault-entry";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import { parseAuthIntent } from "@/lib/auth/auth-intent-shared";
import {
  OAUTH_FLOW_COOKIE,
  OAUTH_FLOW_MAX_AGE_SECONDS,
  createPkcePair,
  gotrueRequestEmailOtp,
  isGoTruePublicConfigured,
  sealOAuthFlow,
} from "@/lib/auth/gotrue-oauth-flow";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { AUTH_INTENT_COOKIE } from "@/lib/auth/auth-intent";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";

function isNoAccountError(message: string): boolean {
  return /signups? not allowed|user not found|unable to validate|otp.*disabled|email not found/i.test(
    message,
  );
}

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
  const intent = parseAuthIntent(typeof rec.intent === "string" ? rec.intent : "login") ?? "login";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "auth-email-otp",
      ipMaxPerMinute: 12,
      emailMaxPerMinute: 6,
    })
  ) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || headerStore.get("host")?.trim() || "tryesi.com";
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const origin = canonicalWebOrigin(`${proto}://${host}`);

  const { verifier, challenge } = createPkcePair();
  const flow = sealOAuthFlow({ verifier, intent, next: productLoginDestination(host, typeof rec.next === "string" ? rec.next : await readLoginNextCookie()) });
  const redirectTo = buildAuthCallbackUrl(origin, intent, flow);
  const { error } = await gotrueRequestEmailOtp({
    email,
    createUser: intent === "signup",
    redirectTo,
    challenge,
  });

  if (error) {
    if (intent === "login" && isNoAccountError(error)) {
      return NextResponse.json(
        { error: "No account found for that email. Sign up first, then sign in." },
        { status: 400 },
      );
    }
    return NextResponse.json({ error }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true });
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
  return response;
}
