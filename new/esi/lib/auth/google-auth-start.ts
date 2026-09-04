import { sanitizeLoginNext } from "@/lib/auth/login-next-path";
import type { AuthIntent } from "@/lib/auth/auth-intent-shared";

/** Full-page Google start. PKCE is minted on the server, not in Safari. */
export function googleAuthStartPath(
  intent: AuthIntent,
  next?: string | null,
): string {
  const params = new URLSearchParams({ intent });
  const safe = sanitizeLoginNext(next);
  if (safe) params.set("next", safe);
  return `/api/auth/google?${params.toString()}`;
}
