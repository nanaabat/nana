/**
 * Per-product CAD setup routes and live-host availability.
 * Non-Echo pages never point at Echo setup APIs.
 */

export type CadSetupProduct = "ooo" | "echo" | "mist" | "orwd" | "inum";

export type ProductSetupRoute = {
  /** Display name for the product (OOO, Echo, Mist, …). */
  label: string;
  /** Universal CTA title. */
  universalTitle: string;
  /** Short lede under the title. */
  universalLede: string;
  /** Version probe URL, or null when setup is unavailable. */
  versionUrl: string | null;
  /**
   * Download URL for a host scope.
   * `all` = every CAD app this product supports.
   * For Echo, unified uses /api/echo/setup (handled separately in UI).
   */
  downloadUrl: (hosts: "all" | string) => string | null;
  /** Filename hint when version probe has not returned. */
  fallbackFilename: (hosts: "all" | string) => string;
  /**
   * CAD tools with a live download for this product today.
   * Empty = honest unavailable for all hosts.
   */
  liveHostTools: readonly string[];
  /** Shown when a selected CAD host is not live for this product. */
  unavailableMessage: (hostLabel: string) => string;
};

const MIST_LIVE = ["rhino"] as const;
const ORWD_LIVE = ["rhino"] as const;
const OOO_LIVE = ["rhino", "revit", "illustrator"] as const;
const ECHO_LIVE = ["rhino", "revit", "illustrator"] as const;

export const PRODUCT_CAD_SETUP: Record<CadSetupProduct, ProductSetupRoute> = {
  ooo: {
    label: "OOO",
    universalTitle: "OOO Setup for all CAD apps",
    universalLede:
      "One download: CAD auth, Esi for every detected CAD app with a live lane, and every model your account is entitled to. Then switch Echo / Mist / Orwrd / combos inside CAD.",
    versionUrl: "/api/ooo/setup/version",
    downloadUrl: (hosts) => `/api/ooo/setup?download=auto&hosts=${hosts}`,
    fallbackFilename: (hosts) =>
      hosts === "all" ? "OOOSetup-all.cmd" : `OOOSetup-${hosts}.cmd`,
    liveHostTools: OOO_LIVE,
    unavailableMessage: (hostLabel) =>
      `OOO Setup for ${hostLabel} is not available yet on this site.`,
  },
  echo: {
    label: "Echo",
    universalTitle: "Echo Setup for all CAD apps",
    universalLede:
      "One download authorizes this PC and installs Echo for every CAD app we find that has a live lane.",
    versionUrl: "/api/echo/setup/version",
    downloadUrl: (hosts) =>
      hosts === "all"
        ? "/api/echo/setup?download=auto"
        : hosts === "rhino"
          ? "/api/rhino/setup?download=auto&version=8"
          : hosts === "revit"
            ? "/api/revit/setup?download=auto"
            : hosts === "illustrator"
              ? "/api/illustrator/setup?download=auto"
              : null,
    fallbackFilename: (hosts) =>
      hosts === "all" ? "EchoSetup-all.cmd" : `EchoSetup-${hosts}.cmd`,
    liveHostTools: ECHO_LIVE,
    unavailableMessage: (hostLabel) =>
      `Echo Setup for ${hostLabel} is not available yet on this site.`,
  },
  mist: {
    label: "Mist",
    universalTitle: "Mist Setup for all CAD apps",
    universalLede:
      "One download: CAD auth, Esi for every detected CAD app that supports Mist today, and Mist canvas. Other models stay optional.",
    versionUrl: "/api/rhino/mist/setup/version",
    downloadUrl: (hosts) => {
      if (hosts === "all" || hosts === "rhino") {
        return "/api/rhino/mist/setup?download=auto&version=8";
      }
      return null;
    },
    fallbackFilename: (hosts) =>
      hosts === "all" ? "MistSetup-all.cmd" : `MistSetup-${hosts}.cmd`,
    liveHostTools: MIST_LIVE,
    unavailableMessage: (hostLabel) =>
      `Mist Setup for ${hostLabel} is not available yet. Mist currently ships for Rhino only.`,
  },
  orwd: {
    label: "Orwrd",
    universalTitle: "Orwrd Setup for all CAD apps",
    universalLede:
      "One download: CAD auth, Esi for every detected CAD app that supports Orwrd today, and forward explore. Other models stay optional.",
    versionUrl: "/api/rhino/orwd/setup/version",
    downloadUrl: (hosts) => {
      if (hosts === "all" || hosts === "rhino") {
        return "/api/rhino/orwd/setup?download=auto&version=8";
      }
      return null;
    },
    fallbackFilename: (hosts) =>
      hosts === "all" ? "ORWDSetup-all.cmd" : `ORWDSetup-${hosts}.cmd`,
    liveHostTools: ORWD_LIVE,
    unavailableMessage: (hostLabel) =>
      `Orwrd Setup for ${hostLabel} is not available yet. Orwrd currently ships for Rhino only.`,
  },
  inum: {
    label: "Inum",
    universalTitle: "Inum Setup for all CAD apps",
    universalLede:
      "Inum Setup will authorize this PC and install Inum for every supported CAD app when connectors ship.",
    versionUrl: null,
    downloadUrl: () => null,
    fallbackFilename: () => "InumSetup.cmd",
    liveHostTools: [],
    unavailableMessage: (hostLabel) =>
      hostLabel === "all CAD apps"
        ? "Inum Setup is not available yet. Connectors are still in progress."
        : `Inum Setup for ${hostLabel} is not available yet. Connectors are still in progress.`,
  },
};

export function productSupportsHost(
  product: CadSetupProduct,
  hostTool: string,
): boolean {
  return PRODUCT_CAD_SETUP[product].liveHostTools.includes(hostTool);
}
