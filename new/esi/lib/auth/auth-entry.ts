import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { isReturningVisitor, RETURNING_VISITOR_COOKIE } from "@/lib/auth/returning-visitor";
import { cookies } from "next/headers";

/** Primary CTA for logged-out users server picks signup vs sign-in. */
export function authEntryPath(next?: string | null, returning?: boolean): string {
  const safe = sanitizeLoginNext(next) ?? "/choose-plan";
  const enc = encodeURIComponent(safe);
  if (returning) return `/login?redirect=${enc}`;
  return `/signup?next=${enc}`;
}

export async function readReturningVisitor(): Promise<boolean> {
  const cookieStore = await cookies();
  return isReturningVisitor(cookieStore.get(RETURNING_VISITOR_COOKIE)?.value);
}

export async function authEntryPathForVisitor(next?: string | null): Promise<string> {
  return authEntryPath(next, await readReturningVisitor());
}
