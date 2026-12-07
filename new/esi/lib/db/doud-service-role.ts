import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client for Doud's own database.
 * Reads DOUD_SUPABASE_URL and DOUD_SUPABASE_SERVICE_ROLE_KEY only.
 * It does not fall back to NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY,
 * and it refuses a tryesi or esixvv URL.
 */
export function createDoudServiceRoleClient(): SupabaseClient | null {
  const url = (process.env.DOUD_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
  const key = (process.env.DOUD_SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !key) return null;
  if (/tryesi\.com|esixvv\.com/i.test(url)) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
