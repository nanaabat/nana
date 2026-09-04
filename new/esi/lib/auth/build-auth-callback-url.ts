import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";

/** OAuth/magic-link callback. Intent + sealed flow survive Google → auth.tryesi.com. */
export function buildAuthCallbackUrl(
  origin: string,
  intent?: "signup" | "login" | null,
  flow?: string | null,
): string {
  const url = new URL(`${canonicalWebOrigin(origin)}/auth/callback`);
  if (intent === "signup" || intent === "login") {
    url.searchParams.set("intent", intent);
  }
  if (flow?.trim()) {
    url.searchParams.set("f", flow.trim());
  }
  return url.toString();
}
