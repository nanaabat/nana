/**
 * OOO engine ↔ Esi product map — internal architecture for building the memory layer.
 *
 * @see lib/ooo/vocabulary.ts — structural term mapping
 * @see lib/ooo/README.md
 */

/** Engine layer — records, stores, and navigates design memory for 2D/3D CAD. */
export const OOO_ENGINE = {
  name: "OOO",
  tagline: "The memory infrastructure",
  role: "engine" as const,
  domain: "2D/3D CAD and creative workflows",
} as const;

/** Product layer — web, desktop, portfolio; consumes OOO engine modules. */
export const ESI_PRODUCT = {
  name: "Esi",
  tagline: "The design time machine",
  role: "product" as const,
} as const;

/** Esi surfaces mapped to OOO engine modules. */
export const ESI_FEATURES_ON_OOO = [
  {
    esiFeature: "Vault timeline",
    oooConcept: "Commit",
    moduleId: "OOO-COMMIT-1",
    description: "Every save becomes a checkpoint on the Chronicle.",
  },
  {
    esiFeature: "Folder pairing",
    oooConcept: "Vault",
    moduleId: "OOO-MAP-1",
    description: "Disk folders map to vault lanes — model, drawings, presentation.",
  },
  {
    esiFeature: "File memory",
    oooConcept: "Artifact",
    moduleId: "OOO-FILE-1",
    description: "Previews, binaries, and sidecars stored with each state.",
  },
  {
    esiFeature: "Time machine",
    oooConcept: "Jump",
    moduleId: "OOO-PTR-1",
    description: "Scrub to any commit; current pointer moves through history.",
  },
  {
    esiFeature: "Branch & merge",
    oooConcept: "Merge",
    moduleId: "OOO-MERGE-1",
    description: "Human-reviewed converge — no silent overwrites on CAD binaries.",
  },
  {
    esiFeature: "Export & restore",
    oooConcept: "Chronicle",
    moduleId: "OOO-EXPORT-1",
    description: "Download exact files from any moment on the timeline.",
  },
] as const;

export type EsiFeatureOnOoo = (typeof ESI_FEATURES_ON_OOO)[number];

/** JSON-safe payload for engine-manifest and tooling. */
export function buildOOOPositioningPayload() {
  return {
    engine: { ...OOO_ENGINE },
    product: { ...ESI_PRODUCT },
    features_on_engine: ESI_FEATURES_ON_OOO.map((row) => ({ ...row })),
  };
}
