import { headers } from "next/headers";
import { ESI_BETA_PREVIEW_HOST } from "@/lib/config/public-hosts";

/**
 * Shown on admin preview host (p4x2q8.tryesi.com) production Supabase/OOO, not public yet.
 */
export async function ProductionPreviewBanner() {
  const host = (await headers()).get("host")?.split(":")[0];
  if (host !== ESI_BETA_PREVIEW_HOST) return null;

  return (
    <div
      role="region"
      aria-label="Production preview notice"
      className="sticky top-0 z-[100] border-b px-4 py-2 text-center text-sm"
      style={{
        borderColor: "var(--esi-border)",
        background: "color-mix(in srgb, var(--esi-text) 8%, var(--esi-bg))",
        color: "var(--esi-text)",
      }}
    >
      <strong>Admin beta preview</strong>: production backend. Authorized team only, not public.
    </div>
  );
}
