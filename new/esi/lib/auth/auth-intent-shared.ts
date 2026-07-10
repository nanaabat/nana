/** Whether the auth attempt was started from signup or login. */
export const AUTH_INTENT_COOKIE = "esi_auth_intent";
export type AuthIntent = "signup" | "login";

const MAX_AGE_SECONDS = 15 * 60;

export function parseAuthIntent(raw: string | null | undefined): AuthIntent | null {
  const value = raw?.trim().toLowerCase();
  if (value === "signup" || value === "login") return value;
  return null;
}

/** Cookie attributes for browser-set intent (LoginForm) and server set. */
export function authIntentCookieOptions(secure: boolean) {
  return {
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    sameSite: "lax" as const,
    secure,
  };
}
