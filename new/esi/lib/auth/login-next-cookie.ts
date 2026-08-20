import { cookies } from "next/headers";
import { sanitizeLoginNext } from "@/lib/auth/login-next-path";

export { sanitizeLoginNext } from "@/lib/auth/login-next-path";

export const LOGIN_NEXT_COOKIE = "esi_auth_next";
const DEFAULT_DEST = "/workspace";

export async function readLoginNextCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOGIN_NEXT_COOKIE)?.value;
  if (!raw) return null;
  try {
    return sanitizeLoginNext(decodeURIComponent(raw));
  } catch {
    return sanitizeLoginNext(raw);
  }
}

/**
 * @deprecated Prefer POST /api/auth/set-next (route handler).
 * Do not call from Server Component pages: cookies().set during RSC render
 * crashes production (see scripts/assert-no-rsc-cookie-set.mjs).
 */
export async function setLoginNextCookie(path: string): Promise<void> {
  const safe = sanitizeLoginNext(path);
  if (!safe) return;
  const cookieStore = await cookies();
  cookieStore.set(LOGIN_NEXT_COOKIE, encodeURIComponent(safe), {
    path: "/",
    maxAge: 15 * 60,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearLoginNextCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(LOGIN_NEXT_COOKIE);
}

export function resolveLoginDestination(
  ...candidates: Array<string | null | undefined>
): string {
  for (const candidate of candidates) {
    const safe = sanitizeLoginNext(candidate);
    if (safe) return safe;
  }
  return DEFAULT_DEST;
}
