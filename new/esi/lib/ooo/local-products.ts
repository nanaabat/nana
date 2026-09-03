/**
 * Local product enablement (CAD machine) vs server entitlements.
 * @see ooo/docs/ooo-setup-architecture.md
 */

import type { OooProductSku } from "@/lib/ooo/product-capabilities";

const ALL: OooProductSku[] = ["echo", "orwd", "mist", "inum", "trace"];

/** Parse `x-ooo-local-products: echo,mist` (or `dood` / `*` = all SKUs Dood can host). */
export function parseLocalProductsHeader(
  raw: string | null | undefined,
): OooProductSku[] | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === "dood" || lower === "*") return [...ALL];
  const allowed = new Set<string>(ALL);
  const out: OooProductSku[] = [];
  const seen = new Set<string>();
  for (const part of trimmed.split(/[\s,]+/)) {
    const id = part.trim().toLowerCase();
    if (!allowed.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id as OooProductSku);
  }
  return out.length ? out : null;
}

/** entitled ∩ local. If local is null (web / unknown), return entitled unchanged. */
export function intersectProductSkus(
  entitled: readonly OooProductSku[],
  local: readonly OooProductSku[] | null | undefined,
): OooProductSku[] {
  if (!local || local.length === 0) return [...entitled];
  const set = new Set(local);
  return entitled.filter((p) => set.has(p));
}

export const OOO_LOCAL_PRODUCTS_HEADER = "x-ooo-local-products" as const;
