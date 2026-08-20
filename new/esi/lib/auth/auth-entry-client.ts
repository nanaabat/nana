import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
import { isReturningVisitor } from "@/lib/auth/returning-visitor";

/** Primary CTA for logged-out users: signup vs sign-in. Safe for client bundles. */
export function authEntryPath(next?: string | null, returning?: boolean): string {
  const safe = sanitizeLoginNext(next) ?? "/choose-plan";
  const enc = encodeURIComponent(safe);
  if (returning) return `/login?redirect=${enc}`;
  return `/signup?next=${enc}`;
}

/** Client-side auth entry when the Next cookie store is unavailable. */
export function authEntryPathFromCookie(next?: string | null): string {
  if (typeof document === "undefined") return "/signup";
  const returning = isReturningVisitor(
    document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("esi_returning="))
      ?.split("=")[1],
  );
  return authEntryPath(next, returning);
}
