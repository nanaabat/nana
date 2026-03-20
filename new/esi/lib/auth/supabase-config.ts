/**
 * Supabase config helpers. Use to check if auth is configured before calling Supabase.
 * Avoids throwing in UI when env is not set (e.g. local dev before .env.local).
 */

export function isSupabaseConfigured(): boolean {
  // IMPORTANT: Use process.env directly so NEXT_PUBLIC_* is consistently inlined
  // for Client Components during hydration.
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
