/** Client-safe auth intent helpers (no next/headers). */

export const AUTH_INTENT_COOKIE = "esi_auth_intent";
export type AuthIntent = "signup" | "login";

const MAX_AGE_SECONDS = 15 * 60;

export function parseAuthIntent(raw: string | null | undefined): AuthIntent | null {
  const value = raw?.trim().toLowerCase();
  if (value === "signup" || value === "login") return value;
  return null;
}

/** Cookie attributes for document.cookie fallback in the browser. */
export function authIntentCookieOptions(secure: boolean) {
  return {
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    sameSite: "lax" as const,
    secure,
  };
}
