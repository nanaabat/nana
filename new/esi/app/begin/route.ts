import { NextResponse } from "next/server";
import { authEntryPath } from "@/lib/auth/auth-entry";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { isReturningVisitor, RETURNING_VISITOR_COOKIE } from "@/lib/auth/returning-visitor";

/**
 * Smart auth entry: first visit → signup; returning visitor → sign-in.
 * Use for [ Begin ], hero CTAs, and "get started" across the site.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = sanitizeLoginNext(url.searchParams.get("next") ?? url.searchParams.get("redirect"));
  const cookieMatch = request.headers.get("cookie")?.match(
    new RegExp(`${RETURNING_VISITOR_COOKIE}=([^;]+)`)
  );
  const returning = isReturningVisitor(cookieMatch?.[1]);

  const dest = authEntryPath(next, returning);
  return NextResponse.redirect(new URL(dest, url.origin));
}
