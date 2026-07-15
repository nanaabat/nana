/**
 * Product capabilities derived from entitlements / SKUs.
 * Rhino and API middleware gate features on these claims — not env flags alone.
 *
 * @see ooo/docs/ooo-modular-products.md
 * @see lib/ooo/host-models.ts
 */

import { env } from "@/config/env";
import { isModuleEnabled, type OOOEntitlementsPayload } from "@/lib/ooo/entitlements";

/** Marketed product keys (SKU atoms). */
export type OooProductSku = "echo" | "orwd" | "mist" | "inum" | "trace";

export type OooCapabilities = {
  echo_capture: boolean;
  echo_chronicle: boolean;
  orwd_explore: boolean;
  orwd_suggest: boolean;
  orwd_brief: boolean;
  mist_collab: boolean;
  inum_multihost: boolean;
  trace_overlay: boolean;
};

export const EMPTY_OOO_CAPABILITIES: OooCapabilities = {
  echo_capture: false,
  echo_chronicle: false,
  orwd_explore: false,
  orwd_suggest: false,
  orwd_brief: false,
  mist_collab: false,
  inum_multihost: false,
  trace_overlay: false,
};

const ALL_SKUS: OooProductSku[] = ["echo", "orwd", "mist", "inum", "trace"];

/** Soft product grant from env (comma list). Empty → derive from modules. */
function parseProductSkusFromEnv(): OooProductSku[] | null {
  const raw = env.ESI_OOO_PRODUCT_SKUS?.trim();
  if (!raw) return null;
  const allowed = new Set<string>(ALL_SKUS);
  const out: OooProductSku[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,]+/)) {
    const id = part.trim().toLowerCase();
    if (!allowed.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id as OooProductSku);
  }
  return out.length ? out : null;
}

/**
 * Which products the account may use.
 * Prefer ESI_OOO_PRODUCT_SKUS; else infer from module pins (beta-friendly).
 */
export function resolveEntitledProducts(ent: OOOEntitlementsPayload): OooProductSku[] {
  const fromEnv = parseProductSkusFromEnv();
  if (fromEnv) return fromEnv;

  const products: OooProductSku[] = [];
  if (isModuleEnabled(ent, "OOO-COMMIT-1")) products.push("echo");
  // Beta: ORWD when pattern module present, or legacy PTR+COMMIT until GA splits SKUs.
  if (
    isModuleEnabled(ent, "OOO-ORWD-PATTERN-1") ||
    (isModuleEnabled(ent, "OOO-PTR-1") && isModuleEnabled(ent, "OOO-COMMIT-1"))
  ) {
    products.push("orwd");
  }
  if (isModuleEnabled(ent, "OOO-MERGE-1")) products.push("mist");
  if (isModuleEnabled(ent, "OOO-MAP-1")) products.push("inum");
  if (isModuleEnabled(ent, "OOO-TRACE-1")) products.push("trace");
  return products;
}

export function capabilitiesFromProducts(products: readonly OooProductSku[]): OooCapabilities {
  const set = new Set(products);
  return {
    echo_capture: set.has("echo"),
    echo_chronicle: set.has("echo"),
    orwd_explore: set.has("orwd"),
    orwd_suggest: set.has("orwd"),
    orwd_brief: set.has("orwd"),
    mist_collab: set.has("mist"),
    inum_multihost: set.has("inum"),
    trace_overlay: set.has("trace"),
  };
}

/** Intersection: only capabilities the user is entitled to. */
export function intersectCapabilities(
  requested: OooCapabilities,
  entitled: OooCapabilities,
): OooCapabilities {
  return {
    echo_capture: requested.echo_capture && entitled.echo_capture,
    echo_chronicle: requested.echo_chronicle && entitled.echo_chronicle,
    orwd_explore: requested.orwd_explore && entitled.orwd_explore,
    orwd_suggest: requested.orwd_suggest && entitled.orwd_suggest,
    orwd_brief: requested.orwd_brief && entitled.orwd_brief,
    mist_collab: requested.mist_collab && entitled.mist_collab,
    inum_multihost: requested.inum_multihost && entitled.inum_multihost,
    trace_overlay: requested.trace_overlay && entitled.trace_overlay,
  };
}

export function hasCapability(
  caps: OooCapabilities,
  key: keyof OooCapabilities,
): boolean {
  return Boolean(caps[key]);
}
