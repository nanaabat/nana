import { ESI_II1_WEB_URL, ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";
import { DOUDING_LABEL, DOUDS_LABEL } from "@/lib/doud/doud-surface-nav";
import { normalizeProfileHandle } from "@/lib/db/profiles";

/** Brand handles reserved on Douding and Douds. Not customer signups. */
export const RESERVED_BRAND_HANDLES = ["aba", "esi"] as const;

export type ReservedBrandHandle = (typeof RESERVED_BRAND_HANDLES)[number];

export type ReservedBrandSurface = "ii1" | "vault";

export type ReservedBrandProfile = {
  handle: ReservedBrandHandle;
  displayName: string;
};

export function isReservedBrandHandle(raw: string | null | undefined): raw is ReservedBrandHandle {
  const handle = normalizeProfileHandle(String(raw ?? ""));
  return (RESERVED_BRAND_HANDLES as readonly string[]).includes(handle);
}

export function reservedBrandProfile(raw: string | null | undefined): ReservedBrandProfile | null {
  const handle = normalizeProfileHandle(String(raw ?? ""));
  if (handle === "esi") return { handle: "esi", displayName: "Esi" };
  if (handle === "aba") return { handle: "aba", displayName: "Aba" };
  return null;
}

/** The other product host for the same reserved handle. Profiles share one database. */
export function reservedBrandOtherSurfaceHref(
  handle: ReservedBrandHandle,
  surface: ReservedBrandSurface,
): { label: string; href: string } {
  if (surface === "vault") {
    return { label: DOUDING_LABEL, href: `${ESI_II1_WEB_URL}/u/${handle}` };
  }
  return { label: DOUDS_LABEL, href: `${ESI_VAULT_WEB_URL}/u/${handle}` };
}
