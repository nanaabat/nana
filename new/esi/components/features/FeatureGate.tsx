import type { ReactNode } from "react";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/db/server";
import { isFeatureEnabled } from "@/lib/features/flags";
import { getRequestCountry } from "@/lib/geo/request-country";

type FeatureGateProps = {
  flag: string;
  children: ReactNode;
  /** Rendered when the flag is off for this viewer (default: nothing). */
  fallback?: ReactNode;
};

/**
 * Server Component gate — hide children unless `isFeatureEnabled` allows.
 * Use for nav, page sections, and CTAs. Pair with route-level checks for APIs.
 */
export async function FeatureGate({ flag, children, fallback = null }: FeatureGateProps) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const country = getRequestCountry(await headers());
  const result = await isFeatureEnabled(flag, {
    email: user?.email,
    userId: user?.id,
    country,
  });
  if (!result.allowed) return <>{fallback}</>;
  return <>{children}</>;
}
