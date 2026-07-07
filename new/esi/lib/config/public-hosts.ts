/**
 * Canonical public web URLs — used for theme routing, auth allowlists, and CI smoke checks.
 * Production beta ships on tryesi.com; esi-main.vercel.app stays as a Vercel alias.
 */

export const ESI_TEST_WEB_URL = "https://esi-test.vercel.app";

/** Primary production URL (custom domain). */
export const ESI_MAIN_WEB_URL = "https://tryesi.com";

/** Hostnames that serve the Aba landing with OS light/dark (no marketing light lock). */
export const ESI_OS_FOLLOW_HOSTS = [
  "localhost",
  "127.0.0.1",
  "esi-test.vercel.app",
  "esi-main.vercel.app",
  "tryesi.com",
  "www.tryesi.com",
] as const;

/** Supabase Auth redirect URL wildcards — keep in sync with scripts/sync-supabase-auth-urls.mjs */
export const ESI_AUTH_REDIRECT_WILDCARDS = [
  `${ESI_TEST_WEB_URL}/**`,
  "https://esi-main.vercel.app/**",
  `${ESI_MAIN_WEB_URL}/**`,
  "https://www.tryesi.com/**",
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
] as const;
