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

export const DOOD_UNIVERSAL_TITLE = "Dood for all CAD apps";

export const DOOD_UNIVERSAL_LEDE = "One install. Sign in once. Models appear when you have access.";

export function doodPerHostLede(hostLabel: string): string {
  return `Dood for ${hostLabel} only.`;
}

export function doodUnavailable(hostLabel: string): string {
  return `Dood for ${hostLabel} is coming soon.`;
}

export function doodDownloadUrl(hosts: "all" | string): string | null {
  if (hosts === "all" || hosts === "rhino" || hosts === "revit" || hosts === "illustrator") {
    return `/api/ooo/setup?download=auto&hosts=${hosts}`;
  }
  return null;
}

export function doodFallbackFilename(hosts: "all" | string): string {
  return hosts === "all" ? "Dood-all.cmd" : `Dood-${hosts}.cmd`;
}
