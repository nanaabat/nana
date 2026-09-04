/**
 * Supabase server client. Use in Server Components, Route Handlers, Server Actions.
 * Creates a new client per request (reads cookies from the request).
 * See docs/esi-code-structure-quick-reference.md.
 */

import { createServerClient } from "@supabase/ssr";
import { cookies, headers as nextHeaders } from "next/headers";
import { env } from "@/config/env";
import { createClient } from "@supabase/supabase-js";
import {
  supabaseCookieOptionsForHost,
  withSupabaseCookieDomain,
} from "@/lib/auth/supabase-cookie-options";

function hostFromHeaders(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || headers.get("host")?.trim() || null;
  return host ? host.split(":")[0] : null;
}

export async function createSupabaseServerClient() {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local"
    );
  }

  // Desktop requests use `Authorization: Bearer <token>` instead of cookie sessions.
  // When present, create a supabase client that authenticates with the bearer token
  // so RLS policies work for `/api/projects/*` and desktop pairing/commit flows.
  const headers = await nextHeaders();
  const authHeader = headers.get("authorization");
  const bearerToken = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : null;

  if (bearerToken) {
    return createClient(url, key, {
      auth: {
        persistSession: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
      },
    });
  }

  const cookieStore = await cookies();
  const host = hostFromHeaders(headers);

  return createServerClient(url, key, {
    cookieOptions: supabaseCookieOptionsForHost(host),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(
              name,
              value,
              withSupabaseCookieDomain(host, options) as Parameters<
                typeof cookieStore.set
              >[2],
            ),
          );
        } catch {
          // Ignored when called from Server Component; middleware handles refresh
        }
      },
    },
  });
}
