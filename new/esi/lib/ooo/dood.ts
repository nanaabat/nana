/**
 * Dood is the CAD adapter. Not Esi (website), not Desk, not OOO (engine),
 * not Echo / ORWD / Mist / Inum / Trace (models inside Dood).
 * @see ooo/docs/dood.md
 */

export const DOOD_NAME = "Dood";

export const DOOD_SURFACES = {
  esi: "Esi",
  desk: "Desk",
  dood: "Dood",
  engine: "OOO",
} as const;

export const DOOD_MODELS = ["echo", "orwd", "mist", "inum", "trace"] as const;

/** Max two words in UI. Prefer empty ledes. */
export const DOOD_UNIVERSAL_TITLE = "All apps";

export const DOOD_UNIVERSAL_LEDE = "";

export function doodPerHostLede(_hostLabel: string): string {
  return "";
}

export function doodUnavailable(_hostLabel: string): string {
  return "Soon";
}

export function doodDownloadUrl(hosts: "all" | string): string | null {
  if (hosts === "all" || hosts === "rhino" || hosts === "revit" || hosts === "illustrator") {
    return `/api/ooo/setup?download=auto&hosts=${hosts}`;
  }
  return null;
}

export function doodFallbackFilename(hosts: "all" | string): string {
  return hosts === "all" ? "DoodSetup-all.cmd" : `DoodSetup-${hosts}.cmd`;
}
