/**
 * Per-product CAD setup cards. Every product page installs Dood.
 * Models are copy + entitlements, not separate adapters.
 */

import {
  DOOD_NAME,
  DOOD_UNIVERSAL_LEDE,
  DOOD_UNIVERSAL_TITLE,
  doodDownloadUrl,
  doodFallbackFilename,
  doodPerHostLede,
  doodUnavailable,
} from "@/lib/ooo/dood";

export type CadSetupProduct = "ooo" | "echo" | "mist" | "orwd" | "inum";

export type ProductSetupRoute = {
  /** Display name for the installer (Dood). */
  label: string;
  /** Universal CTA title. */
  universalTitle: string;
  /** Short lede under the title. */
  universalLede: string;
  /** Version probe URL, or null when setup is unavailable. */
  versionUrl: string | null;
  downloadUrl: (hosts: "all" | string) => string | null;
  fallbackFilename: (hosts: "all" | string) => string;
  liveHostTools: readonly string[];
  unavailableMessage: (hostLabel: string) => string;
};

const DOOD_LIVE = ["rhino", "revit", "illustrator"] as const;

function doodRoute(universalLede = DOOD_UNIVERSAL_LEDE): ProductSetupRoute {
  return {
    label: DOOD_NAME,
    universalTitle: DOOD_UNIVERSAL_TITLE,
    universalLede,
    versionUrl: "/api/ooo/setup/version",
    downloadUrl: doodDownloadUrl,
    fallbackFilename: doodFallbackFilename,
    liveHostTools: DOOD_LIVE,
    unavailableMessage: doodUnavailable,
  };
}

export const PRODUCT_CAD_SETUP: Record<CadSetupProduct, ProductSetupRoute> = {
  ooo: doodRoute(),
  echo: doodRoute("Install Dood. Echo runs inside it."),
  mist: doodRoute("Install Dood. Mist appears when available."),
  orwd: doodRoute("Install Dood. Orwrd appears when available."),
  inum: doodRoute("Install Dood. Inum appears when available."),
};

export function productSupportsHost(
  product: CadSetupProduct,
  hostTool: string,
): boolean {
  return PRODUCT_CAD_SETUP[product].liveHostTools.includes(hostTool);
}

export { doodPerHostLede };
