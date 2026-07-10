import { cookies } from "next/headers";

/** Whether the auth attempt was started from signup or login. */
export const AUTH_INTENT_COOKIE = "esi_auth_intent";
export type AuthIntent = "signup" | "login";

const MAX_AGE_SECONDS = 15 * 60;

export function parseAuthIntent(raw: string | null | undefined): AuthIntent | null {
  const value = raw?.trim().toLowerCase();
  if (value === "signup" || value === "login") return value;
  return null;
}

export async function readAuthIntentCookie(): Promise<AuthIntent | null> {
  const cookieStore = await cookies();
  return parseAuthIntent(cookieStore.get(AUTH_INTENT_COOKIE)?.value);
}

export async function setAuthIntentCookie(intent: AuthIntent): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_INTENT_COOKIE, intent, {
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearAuthIntentCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_INTENT_COOKIE);
}
