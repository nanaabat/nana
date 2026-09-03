/**
 * Which models Dood may expose on this Esi host.
 * tryesi / p4x2q8: Echo only until other models are ready.
 * esi-test / localhost: Echo plus Orwrd, Mist, Inum, Trace when entitled.
 */

import { hostReleaseStage } from "@/lib/auth/release-stage";
import type { OooProductSku } from "@/lib/ooo/product-capabilities";

export const TRYESI_DOOD_SKUS: readonly OooProductSku[] = ["echo"];

export function doodSkuAllowlistForAppUrl(
  appUrl: string | null | undefined,
): readonly OooProductSku[] | "all" {
  let host = "";
  const raw = appUrl?.trim() ?? "";
  if (raw) {
    try {
      host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
    } catch {
      host = raw.replace(/^https?:\/\//i, "").split("/")[0]?.split(":")[0] ?? "";
    }
  }
  if (!host || host === "localhost" || host === "127.0.0.1") return "all";
  const stage = hostReleaseStage(host);
  if (stage === "production" || stage === "admin-beta") return TRYESI_DOOD_SKUS;
  return "all";
}

export function filterDoodSkusForHost(
  skus: readonly OooProductSku[],
  appUrl: string | null | undefined,
): OooProductSku[] {
  const allow = doodSkuAllowlistForAppUrl(appUrl);
  if (allow === "all") return [...skus];
  const set = new Set(allow);
  return skus.filter((s) => set.has(s));
}

export function extraDoodModelsOnHost(host: string | null | undefined): boolean {
  const h = (host ?? "").split(":")[0] || "localhost";
  return doodSkuAllowlistForAppUrl(`https://${h}`) === "all";
}
