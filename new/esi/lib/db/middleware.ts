/**
 * Supabase client for Next.js middleware. Uses request/response cookies.
 * Separate from server.ts because middleware runs in Edge and has different cookie API.
 */

import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import type { NextResponse } from "next/server";
import { env } from "@/config/env";
import {
  supabaseCookieOptionsForHost,
  withSupabaseCookieDomain,
} from "@/lib/auth/supabase-cookie-options";

export function createSupabaseMiddlewareClient(
  request: NextRequest,
  response: NextResponse
) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }

  const host = request.nextUrl.hostname;

  return createServerClient(url, key, {
    cookieOptions: supabaseCookieOptionsForHost(host),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(
            name,
            value,
            withSupabaseCookieDomain(host, options) as Parameters<
              typeof response.cookies.set
            >[2],
          ),
        );
      },
    },
  });
}
