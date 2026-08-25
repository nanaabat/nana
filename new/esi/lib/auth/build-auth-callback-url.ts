import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";

/** OAuth/magic-link callback. Optional intent survives Google → auth.tryesi.com → app. */
export function buildAuthCallbackUrl(
  origin: string,
  intent?: "signup" | "login" | null,
): string {
  const base = `${canonicalWebOrigin(origin)}/auth/callback`;
  if (intent === "signup" || intent === "login") {
    return `${base}?intent=${intent}`;
  }
  return base;
}
