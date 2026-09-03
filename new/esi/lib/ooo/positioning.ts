/**
 * OOO engine ↔ Esi product map — internal architecture for building the memory layer.
 *
 * @see lib/vault/core-model.ts — full stack (OOO, GOS, Git, TEROS, ESI, Line)
 * @see lib/ooo/vocabulary.ts — structural term mapping
 */

import { buildTerosVocabularyPayload } from "@/lib/teros/vocabulary";
import { buildVaultCoreModelPayload } from "@/lib/vault/core-model";

/** Engine layer — records, stores, and navigates design memory. */
export const OOO_ENGINE = {
  name: "OOO",
  tagline: "The memory infrastructure",
  role: "engine" as const,
  domain: "Geometry, code, and creative artifacts under a Vault",
} as const;

/** Product layer — web, desktop, portfolio; consumes OOO + GOS + TEROS. Social: II.I + Line. */
export const ESI_PRODUCT = {
  name: "Esi",
  tagline: "The digital time machine",
  role: "product" as const,
} as const;

/** Esi surfaces mapped to OOO engine modules. */
export const ESI_FEATURES_ON_OOO = [
  {
    esiFeature: "Vault timeline",
    oooConcept: "Seal",
    moduleId: "OOO-COMMIT-1",
    description: "Every Seal becomes a frame on Chronicle.",
  },
  {
    esiFeature: "Folder pairing",
    oooConcept: "Vault",
    moduleId: "OOO-MAP-1",
    description: "Disk folders map to vault home; folder is not the vault.",
  },
  {
    esiFeature: "File memory",
    oooConcept: "Artifact",
    moduleId: "OOO-FILE-1",
    description: "Previews, binaries, and sidecars stored with each Seal.",
  },
  {
    esiFeature: "Time machine",
    oooConcept: "Land / Jump",
    moduleId: "OOO-PTR-1",
    description: "Scrub Chronicle; travel through remembered states.",
  },
  {
    esiFeature: "Branch & merge",
    oooConcept: "Path / Fold",
    moduleId: "OOO-MERGE-1",
    description: "TEROS: human-reviewed Fold; no silent overwrites.",
  },
  {
    esiFeature: "Export & restore",
    oooConcept: "Chronicle",
    moduleId: "OOO-EXPORT-1",
    description: "Download exact files from any Seal on the timeline.",
  },
] as const;

export type EsiFeatureOnOoo = (typeof ESI_FEATURES_ON_OOO)[number];

/** JSON-safe payload for engine-manifest and tooling. */
export function buildOOOPositioningPayload() {
  return {
    engine: { ...OOO_ENGINE },
    product: { ...ESI_PRODUCT },
    features_on_engine: ESI_FEATURES_ON_OOO.map((row) => ({ ...row })),
    vault_core_model: buildVaultCoreModelPayload(),
    teros: buildTerosVocabularyPayload(),
  };
}
