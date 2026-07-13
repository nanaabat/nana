import { NextResponse } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  TERMS_ACCEPT_COOKIE,
  TERMS_ACCEPT_MAX_AGE,
} from "@/lib/auth/terms-accept-cookie";
import { TERMS_OF_SERVICE, PRIVACY_POLICY } from "@/lib/legal/legal-docs";

/** Mark that the signup form checked Terms + Privacy (survives OAuth redirect). */
export async function POST(request: Request) {
  let body: { accepted?: boolean };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }
  if (!body.accepted) {
    return jsonError(request, 400, {
      code: "acceptance_required",
      message: "Acceptance required",
    });
  }

  const payload = JSON.stringify({
    terms: TERMS_OF_SERVICE.version,
    privacy: PRIVACY_POLICY.version,
    at: new Date().toISOString(),
  });

  const response = jsonOk(request, { ok: true });
  response.cookies.set(TERMS_ACCEPT_COOKIE, payload, {
    path: "/",
    maxAge: TERMS_ACCEPT_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function DELETE(request: Request) {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(TERMS_ACCEPT_COOKIE);
  // Keep CORS/helpers consistent with jsonOk when possible
  void request;
  return response;
}
