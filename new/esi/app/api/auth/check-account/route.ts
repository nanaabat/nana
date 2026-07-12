import { NextResponse } from "next/server";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";

/**
 * Login gate helper — intentionally does not reveal whether an email has an account.
 * Enumeration is closed; LoginForm relies on OTP (shouldCreateUser: false) errors.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email =
    typeof body === "object" && body && "email" in body
      ? String((body as { email?: unknown }).email ?? "")
          .trim()
          .toLowerCase()
      : "";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "auth-check-account",
      ipMaxPerMinute: 30,
      emailMaxPerMinute: 10,
    })
  ) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  // Constant response — never probe auth.admin for existence.
  return NextResponse.json({ configured: true });
}
