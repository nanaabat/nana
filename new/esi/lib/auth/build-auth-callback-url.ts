/** OAuth/magic-link callback. Optional intent survives Google → auth.tryesi.com → app. */
export function buildAuthCallbackUrl(
  origin: string,
  intent?: "signup" | "login" | null,
): string {
  const base = `${origin.replace(/\/+$/, "")}/auth/callback`;
  if (intent === "signup" || intent === "login") {
    return `${base}?intent=${intent}`;
  }
  return base;
}
