import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import {
  applyGoTrueSessionCookies,
  gotrueSignUpEmail,
  isGoTruePublicConfigured,
} from "@/lib/auth/gotrue-oauth-flow";
import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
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

  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = forwarded || headerStore.get("host")?.trim() || "tryesi.com";
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const origin = canonicalWebOrigin(`${proto}://${hostHeader}`);
  const redirectTo = buildAuthCallbackUrl(origin, "signup");

  const { session, needsEmail, error } = await gotrueSignUpEmail({
    email,
    password,
    redirectTo,
  });
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }

  const response = NextResponse.json({
    ok: true,
    next,
    needsEmail,
  });
  if (session) {
    applyGoTrueSessionCookies(
      response,
      session,
      hostHeader.split(":")[0] || null,
    );
  }
  return response;
}
