import { headers } from "next/headers";
import { ESI_BETA_PREVIEW_HOST } from "@/lib/config/public-hosts";

/**
 * Shown on admin preview host (p4x2q8.tryesi.com) — production Supabase/OOO, not public yet.
 */
export async function ProductionPreviewBanner() {
  const host = (await headers()).get("host")?.split(":")[0];
  if (host !== ESI_BETA_PREVIEW_HOST) return null;

  return (
    <div
      role="region"
      aria-label="Production preview notice"
      className="sticky top-0 z-[100] border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-center text-sm text-amber-950 dark:text-amber-100"
    >
      <strong>Admin beta preview</strong> — production Supabase + ooo-esi-main. Only{" "}
      <code className="rounded bg-amber-950/10 px-1">ESI_ADMIN_EMAILS</code> can use this host before tryesi.com ships.
    </div>
  );
}
