/** OAuth/magic-link callback without query params (Supabase allow-list friendly). */
export function buildAuthCallbackUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/auth/callback`;
}
