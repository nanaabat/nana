import { NextResponse } from "next/server";
import {
  TERMS_ACCEPT_COOKIE,
  TERMS_ACCEPT_MAX_AGE,
} from "@/lib/auth/terms-accept-cookie";

/** Mark that the signup form checked Terms + Privacy (survives OAuth redirect). */
export async function POST(request: Request) {
  let body: { accepted?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.accepted) {
    return NextResponse.json({ error: "Acceptance required" }, { status: 400 });
  }

  const payload = JSON.stringify({
    terms: "current",
    privacy: "current",
    at: new Date().toISOString(),
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(TERMS_ACCEPT_COOKIE, payload, {
    path: "/",
    maxAge: TERMS_ACCEPT_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(TERMS_ACCEPT_COOKIE);
  return response;
}
