/**
 * Doud is the user-facing CAD adapter name (say dude). Internal code paths stay `dood`.
 * Not Esi (website), not Desk, not OOO (engine),
 * not Echo / ORWD / Mist / Inum / Trace (models inside Doud).
 * @see ooo/docs/dood.md
 */

/** User-facing CAD adapter name (say it like "dude"). */
export const DOOD_NAME = "Doud";

/** One-line pronunciation hint for setup pages and installers. */
export const DOUD_PRONUNCIATION_HINT = "Sounds like dude.";

export const DOOD_SURFACES = {
  esi: "Esi",
  desk: "Desk",
  dood: "Doud",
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

export function doodDownloadUrl(
  hosts: "all" | string,
  buddy: "quiet" | "voice" = "quiet",
): string | null {
  if (hosts === "all" || hosts === "rhino" || hosts === "revit" || hosts === "illustrator") {
    const buddyQs = buddy === "voice" ? "&buddy=voice" : "";
    return `/api/ooo/setup?download=auto&hosts=${hosts}${buddyQs}`;
  }
  return null;
}

export function doodFallbackFilename(
  hosts: "all" | string,
  buddy: "quiet" | "voice" = "quiet",
): string {
  const tag = buddy === "voice" ? "-doud" : "";
  return hosts === "all" ? `DoodSetup-all${tag}.cmd` : `DoodSetup-${hosts}${tag}.cmd`;
}
