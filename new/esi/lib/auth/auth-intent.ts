import { cookies } from "next/headers";
import {
  AUTH_INTENT_COOKIE,
  parseAuthIntent,
  type AuthIntent,
} from "@/lib/auth/auth-intent-shared";

export {
  AUTH_INTENT_COOKIE,
  parseAuthIntent,
  type AuthIntent,
} from "@/lib/auth/auth-intent-shared";

const MAX_AGE_SECONDS = 15 * 60;

export async function readAuthIntentCookie(): Promise<AuthIntent | null> {
  const cookieStore = await cookies();
  return parseAuthIntent(cookieStore.get(AUTH_INTENT_COOKIE)?.value);
}

/**
 * Prefer POST /api/auth/set-intent. Safe from route handlers; never call from
 * Server Component pages (RSC cannot mutate cookies in production).
 */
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
