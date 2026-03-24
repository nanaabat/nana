import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/config/env";

/**
 * Optional service-role client for server-only operations that must bypass RLS
 * (e.g. desktop auth handoff after session is verified).
 * Returns null if SUPABASE_SERVICE_ROLE_KEY is not set.
 */
export function createSupabaseServiceRoleClient(): SupabaseClient | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
