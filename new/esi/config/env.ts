/**
 * All env vars read through this file. Add validation when Supabase/Stripe are wired.
 * See docs/esi-code-structure-quick-reference.md.
 */

function getEnv(key: string): string {
  const v = process.env[key];
  if (v == null || v === "") return "";
  return v;
}

export const env = {
  NEXT_PUBLIC_APP_URL: getEnv("NEXT_PUBLIC_APP_URL") || "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: getEnv("NEXT_PUBLIC_SUPABASE_URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: getEnv(
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"
  ),
};
