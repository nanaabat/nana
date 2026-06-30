import { NextResponse } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { LOGIN_NEXT_COOKIE, sanitizeLoginNext } from "@/lib/auth/login-next-cookie";

/** Set post-auth destination cookie (Route Handler — pages cannot set cookies in Next 15). */
export async function POST(request: Request) {
  let body: { next?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const safe = sanitizeLoginNext(body.next);
  const response = jsonOk(request, { ok: true });
  if (safe) {
    response.cookies.set(LOGIN_NEXT_COOKIE, encodeURIComponent(safe), {
      path: "/",
      maxAge: 15 * 60,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}
