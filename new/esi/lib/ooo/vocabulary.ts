/**
 * OOO vocabulary — structural terms for design memory (vaults, sheets, seals, Chronicle).
 *
 * The `reference` column lists version-control concepts used only when designing
 * OOO primitives — not shown in the Esi product UI.
 *
 * @see docs/vault-core-model.md
 * @see lib/vault/core-model.ts
 */

import { SEAL_IMMUTABILITY, VAULT_OBJECTS } from "@/lib/vault/core-model";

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
    notes: VAULT_OBJECTS.vault.definition,
  },
  {
    reference: "Working file",
    ooo: "Sheet",
    esi: "Sheet",
    notes: VAULT_OBJECTS.sheet.definition,
  },
  {
    reference: "Working tree folder",
    ooo: "Vault home",
    esi: "Linked folder",
    notes: "Optional .tv/vault.json folder (TEROS); legacy .ooo still read. Not the vault itself.",
  },
  {
    reference: "Fine-grained event",
    ooo: "Moment",
    esi: "History row",
    notes: VAULT_OBJECTS.moment.definition,
  },
  {
    reference: "Tagged commit",
    ooo: "Seal",
    esi: "Seal",
    notes: SEAL_IMMUTABILITY.definition,
  },
  { reference: "Branch", ooo: "Branch / Path", esi: "Path", notes: "Parallel lineage (TEROS lane)." },
  { reference: "Merge", ooo: "Merge / Zip", esi: "Fold / Zip", notes: "Explicit human converge; Fold never overwrites a Seal." },
  { reference: "Checkout", ooo: "Land / Jump", esi: "Time machine", notes: "Explicit travel through history." },
  { reference: "History / log", ooo: "Chronicle", esi: "Chronicle", notes: VAULT_OBJECTS.chronicle.definition },
  { reference: "Workspace", ooo: "Workspace", esi: "Studio", notes: "Where the maker works." },
  { reference: "HEAD", ooo: "Current", esi: "Current", notes: VAULT_OBJECTS.current.definition },
] as const;

/** Engine vs product naming (no user-facing copy). */
export const OOO_LAYER_NAMES = {
  engine: "OOO",
  engineTagline: "The memory infrastructure",
  product: "Esi",
  productTagline: "The digital time machine",
} as const;

/** Canonical OOO terms used in engine contracts and docs. */
export const OOO_CORE_TERMS = [
  "Vault",
  "Sheet",
  "Moment",
  "Seal",
  "Chronicle",
  "Land",
  "Path",
  "Current",
] as const;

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
