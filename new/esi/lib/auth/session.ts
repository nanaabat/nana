/**
 * Auth session helpers. Single place for "get current user" and session checks.
 * Used by app layout, API routes, and protected pages.
 * See docs/esi-code-structure-quick-reference.md.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import type { User } from "@supabase/supabase-js";

/** Server-only: get current user. Returns null if not authenticated or Supabase not configured. */
export async function getCurrentUser(): Promise<User | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    // `createSupabaseServerClient()` supports both:
    // - cookie sessions (web)
    // - `Authorization: Bearer <token>` sessions (desktop)
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  } catch {
    return null;
  }
}

/** Server-only: Supabase access token for Rhino handoff / setup scripts. */
export async function getServerAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** Server-only: Supabase refresh token for Rhino handoff (long-lived session renewal). */
export async function getServerRefreshToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.refresh_token ?? null;
  } catch {
    return null;
  }
}

/** Client-only: get session. Use in Client Components. */
export async function getSession() {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session;
  } catch {
    return null;
  }
}
