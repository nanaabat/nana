/**
 * Supabase browser client. Use in Client Components only.
 * Uses process.env directly so Next.js inlines NEXT_PUBLIC_* at build time.
 * See docs/esi-code-structure-quick-reference.md.
 */

import { createBrowserClient } from "@supabase/ssr";
import { supabaseCookieOptionsForHost } from "@/lib/auth/supabase-cookie-options";

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local, then restart the dev server."
    );
  }

  const host =
    typeof window !== "undefined" ? window.location.hostname : null;

  return createBrowserClient(url, key, {
    cookieOptions: supabaseCookieOptionsForHost(host),
  });
}
