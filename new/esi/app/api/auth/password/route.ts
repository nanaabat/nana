import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { applyGoTrueSessionCookies, gotruePasswordGrant, isGoTruePublicConfigured } from "@/lib/auth/gotrue-oauth-flow";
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

  if (!email || !email.includes("@") || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "auth-password",
      ipMaxPerMinute: 12,
      emailMaxPerMinute: 8,
    })
  ) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { session, error } = await gotruePasswordGrant(email, password);
  if (!session) {
    return NextResponse.json({ error: error ?? "Could not sign in." }, { status: 401 });
  }

  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    headerStore.get("host")?.trim() ||
    null;
  const response = NextResponse.json({ ok: true, next });
  applyGoTrueSessionCookies(response, session, host ? host.split(":")[0] : null);
  return response;
}
