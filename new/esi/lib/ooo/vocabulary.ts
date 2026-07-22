/**
 * OOO vocabulary — structural terms for 2D/3D CAD memory (vaults, commits, Chronicle, …).
 *
 * The `reference` column lists familiar version-control concepts used only when
 * designing OOO primitives — not shown in the Esi product UI.
 *
 * @see docs/ooo-vocabulary.md
 */

export type OooVocabularyRow = {
  /** Structural reference (version-control shape) — internal design only */
  reference: string;
  /** OOO engine term */
  ooo: string;
  /** Esi product surface (when different from OOO) */
  esi?: string;
  notes?: string;
};

/** Core OOO terms — how design memory is named in engine code and APIs. */
export const OOO_VOCABULARY: readonly OooVocabularyRow[] = [
  {
    reference: "Repository",
    ooo: "Vault",
    esi: "Vault",
    notes: "Project memory container (many sheets). Display title renameable.",
  },
  {
    reference: "Working file",
    ooo: "Sheet",
    esi: "Sheet",
    notes: "One CAD file under a vault; sheet name = filename. Not Trace.",
  },
  {
    reference: "Working tree folder",
    ooo: "Vault home",
    esi: "Linked folder",
    notes: "Optional .ooo/vault.json folder; not the vault itself.",
  },
  { reference: "Commit", ooo: "Moment", esi: "History row / Seal tip", notes: "Recorded state on a sheet." },
  { reference: "Branch", ooo: "Branch", esi: "Branch", notes: "Parallel lineage." },
  { reference: "Merge", ooo: "Merge / Zip", esi: "Merge room / Zip", notes: "Explicit human converge for binaries." },
  { reference: "Checkout", ooo: "Land / Jump", esi: "Time machine", notes: "Explicit travel through history." },
  { reference: "History / log", ooo: "Chronicle", esi: "Timeline", notes: "Append-only design history (filter by sheet when known)." },
  { reference: "Workspace", ooo: "Workspace", esi: "Studio", notes: "Where the maker works." },
  { reference: "HEAD", ooo: "Current / tip", esi: "Now", notes: "Active tip on the working sheet." },
] as const;

/** Engine vs product naming (no user-facing copy). */
export const OOO_LAYER_NAMES = {
  engine: "OOO",
  engineTagline: "The memory infrastructure",
  product: "Esi",
  productTagline: "The design time machine",
} as const;

/** Canonical OOO terms used in engine contracts and docs. */
export const OOO_CORE_TERMS = ["Vault", "Sheet", "Moment", "Chronicle", "Land", "Branch", "Seal"] as const;

export type OooCoreTerm = (typeof OOO_CORE_TERMS)[number];

/** @deprecated Use OOO_VOCABULARY */
export const OOO_GIT_VOCABULARY = OOO_VOCABULARY.map((row) => ({
  git: row.reference,
  ooo: row.ooo,
  esi: row.esi,
  notes: row.notes,
}));

/** @deprecated Use OOO_LAYER_NAMES */
export const OOO_PRODUCT_VOCABULARY = OOO_LAYER_NAMES;

/** @deprecated Use OOO_CORE_TERMS */
export const OOO_SURFACE_VOCABULARY = OOO_CORE_TERMS;

export function buildOOOVocabularyPayload() {
  return {
    terms: OOO_VOCABULARY.map((row) => ({ ...row })),
    layers: { ...OOO_LAYER_NAMES },
    core_terms: [...OOO_CORE_TERMS],
  };
}
