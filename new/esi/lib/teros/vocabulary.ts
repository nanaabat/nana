/**
 * TEROS (TV) — versioning for geometry and code.
 *
 * T(giT) + ER(Operating) + OS(GOS).
 * Git already exists (industry). GOS is Aba-built (borrows OOO, aligns with git).
 * TEROS / TV is the unified collab flow on existing git + GOS.
 *
 * Internal engine name; designer UI uses Path, Office Hours, Fold, Pinup.
 *
 * @see lib/vault/core-model.ts
 * @see docs/vault-core-model.md
 */

export const TEROS_ENGINE = {
  name: "TEROS",
  aliases: ["TV"] as const,
  tagline: "Versioning for geometry and code",
  etymology: "T(giT) + ER(Operating) + OS(GOS)",
  role: "Lanes (Paths), Current, Office Hours, Checks, Crit, Fold, Pinup on existing git + GOS.",
  bases: {
    git: "Existing industry code versioning (not invented by Aba).",
    gos: "Aba-built geometry versioning: borrows OOO memory; shaped like git so TV can unify both.",
  },
} as const;

export const TEROS_PRODUCT_COPY = {
  officeHours:
    "TEROS proposal: lane to main across crafts. Fold lands on Pinup.",
  checks: "TEROS gates on open Office Hours. Pass, fail, or pending until Fold.",
  fold: "TEROS Fold accepts proposed work and moves Current forward without erasing history.",
  path: "Path = parallel line of work (lane). Alternate futures coexist.",
} as const;

/** Sheet kind → which engine seals; TEROS flows both. */
export const TEROS_SEAL_BY_SHEET_KIND = {
  geometry: "GOS",
  cad: "GOS",
  code: "Git",
  media: "OOO",
} as const;

export type TerosSheetKind = keyof typeof TEROS_SEAL_BY_SHEET_KIND;

export function sealEngineForSheetKind(kind: string): string {
  const k = String(kind || "").toLowerCase();
  if (k === "geometry" || k === "cad") return "GOS";
  if (k === "code") return "Git";
  return "OOO";
}

export function buildTerosVocabularyPayload() {
  return {
    engine: { ...TEROS_ENGINE },
    product: { ...TEROS_PRODUCT_COPY },
    seal_by_sheet_kind: { ...TEROS_SEAL_BY_SHEET_KIND },
  };
}
