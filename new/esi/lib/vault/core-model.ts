/**
 * Canonical Vault core model for ESI and all engine layers.
 *
 * Single source of truth: OOO, GOS, TEROS (TV), Echo, ESI, II.I, Line, and future surfaces
 * must align with definitions and invariants here.
 *
 * @see docs/vault-core-model.md
 */

import { echoSheetBindPayload } from "@/lib/vault/sheet-thread";

/**
 * Engine / product stack (bottom to top). Internal names; not designer UI.
 *
 * Git already exists (industry tool; not invented here).
 * GOS is ours: borrows OOO memory and aligns with git shape so TEROS (TV) can unify both.
 * TEROS / TV sits on existing git + GOS.
 */
export const VAULT_STACK = [
  {
    id: "ooo",
    name: "OOO",
    tagline: "Memory infrastructure",
    role: "Remember and reconstruct what was built (blobs, events, host deltas).",
  },
  {
    id: "gos",
    name: "GOS",
    tagline: "Geometry Operating System",
    role: "Geometry versioning we create: seals, source geometry, sheet history. Borrows OOO; shaped like git so TEROS can unify geometry and code.",
    etymology: "Geometry Operating System. Borrows OOO; aligns with git.",
  },
  {
    id: "git",
    name: "Git",
    tagline: "Existing code versioning",
    role: "Industry git (already exists; not ours). TEROS uses real commits, repos, and trees for code sheets.",
  },
  {
    id: "teros",
    name: "TEROS",
    aliases: ["TV"] as const,
    tagline: "Versioning for geometry and code",
    role: "Unified flow on existing git + GOS: lanes (Paths), Current, Office Hours, Fold, Pull.",
    etymology: "T(giT) + ER(Operating) + OS(GOS). Git + GOS as one collab engine.",
  },
  {
    id: "esi",
    name: "Esi",
    tagline: "Digital time machine",
    role: "Product: travel through what was built. Chronicle (visual), Vault Hub, accounts.",
  },
] as const;

export type VaultStackLayerId = (typeof VAULT_STACK)[number]["id"];

/**
 * OOO host models (Core SKUs). One session, one core_token, entitlements.
 * Not social media. Not GOS/TV.
 */
export const OOO_HOST_MODELS = [
  {
    id: "echo",
    name: "Echo",
    role: "Capture, Seal, Land, History. Exact rebuild from memory.",
  },
  {
    id: "orwd",
    name: "ORWD",
    role: "Intelligence over Echo memory: pattern, suggest, human-gated Land.",
  },
  {
    id: "mist",
    name: "Mist",
    role: "Live multiplayer seats on a vault.",
  },
  {
    id: "inum",
    name: "Inum",
    role: "Multi-host / cross-CAD spine (ToolRef, connector parity).",
  },
  {
    id: "trace",
    name: "Trace",
    role: "Trace-paper pad: Push, Flip, Dim, Carry forward.",
  },
] as const;

export type OooHostModelId = (typeof OOO_HOST_MODELS)[number]["id"];

/**
 * Social surfaces on Esi. Not Core models. Not GOS/TV.
 */
export const SOCIAL_SURFACES = [
  {
    id: "ii1",
    name: "II.I",
    role: "Social media: feed, profile, Moments as posts, engagement.",
  },
  {
    id: "line",
    name: "Line",
    role: "Social messaging: Vault Line, Crit Line, Direct Line. Anchored talk, not Vault Thread.",
  },
] as const;

export type SocialSurfaceId = (typeof SOCIAL_SURFACES)[number]["id"];

/** Product one-liner. */
export const ESI_VAULT_TAGLINE =
  "Esi is a digital time machine for things being built.";

/** Canonical object definitions (Vault world). */
export const VAULT_OBJECTS = {
  vault: {
    question: "What thing are we remembering?",
    definition:
      "Persistent memory and collaboration boundary for one project. Immutable vault_id; renameable display name. Not a folder, file, or bucket.",
    implementation: "projects + ooo_vault_links (canonical vault_id)",
  },
  sheet: {
    question: "What thing is evolving?",
    definition:
      "Tracked thing within a Vault whose state changes over time. CAD, code, drawing, video, PDF, simulation, and more. Belongs to exactly one Vault.",
    implementation: "sheet_key + sheet_kind (derived today; first-class table planned)",
  },
  seal: {
    question: "What was this thing at this moment?",
    definition:
      "Immutable remembered state of a Sheet at a point in time. Never overwritten. New work creates a new Seal.",
    layers: {
      gos: "gos_moments (geometry manifest + CAS refs)",
      echo: "OooSeal tip moment + ooo_echo_seals product row",
      git: "commit SHA / tree ref (code sheets, TEROS flow)",
      legacy: "states (web seed, bridged into Chronicle)",
    },
  },
  moment: {
    question: "What happened between Seals?",
    definition:
      "Fine-grained event between Seals. Echo captures Moments. Chronicle works without them; Echo increases resolution.",
    implementation: "ooo_moments / ooo_events (not a Seal)",
  },
  current: {
    question: "What should the team use now?",
    definition:
      "Accepted present Seal for a Sheet. Not always newest. Return to old direction creates a new Seal; history stays.",
    implementation: "Explicit current_seal_id per sheet (planned); main-lane head today",
  },
  path: {
    question: "What alternate future was explored?",
    definition: "Parallel Seal lineage. Paths coexist; none are destroyed.",
    productName: "Path",
    implementation: "lane_key on gos_moments / TEROS",
  },
  thread: {
    question: "What line of development connects these things?",
    definition:
      "Optional line connecting related Sheets. Many-to-many. A Sheet never requires a Thread.",
    implementation: "vault_threads + vault_thread_sheets. API: GET/POST /api/projects/[id]/threads",
  },
  chronicle: {
    question: "Show me the project through time.",
    definition:
      "Visual time machine. Scrubbing changes what you see. Sheet, Thread, and Vault temporal levels.",
    implementation: "unified Chronicle timeline + scrubber UI",
  },
} as const;

/** Seal immutability contract (all layers). */
export const SEAL_IMMUTABILITY = {
  definition: "A Seal is an immutable remembered state of a Sheet.",
  immutable: [
    "seal_id / moment id / tip_record_id",
    "parent sheet",
    "sealed_at timestamp",
    "creator",
    "geometry manifest / commit SHA / content refs",
    "lineage parent seal",
  ],
  mutableMetadataOnly: [
    "display name (Echo Seal)",
    "note / why",
    "pin_status",
    "dismissed_at (UI hide only; does not erase state)",
  ],
  never: [
    "Overwrite seal bytes or manifest in place",
    "Delete seal without soft-delete policy (GOS delete to be restricted)",
    "Change which tip a Seal pointed at",
  ],
} as const;

/** Line family vs Vault Thread. Never mix namespaces. */
export const LINE_VS_THREAD = {
  line: {
    family: "Social messaging (with II.I)",
    kinds: ["vault_line", "crit_line", "direct_line"] as const,
    rule: "Messages carry Sheet, Seal, Office Hours, PinUp, people context. Social surface, not a Core model.",
  },
  thread: {
    family: "Vault development line",
    rule: "Optional many-to-many Sheet grouping. Never use 'thread' in Line product names.",
  },
  renames: {
    thread_line: "crit_line",
    vault_chain: "vault_line",
    direct_chain: "direct_line",
  },
} as const;

/** TEROS collab loop on every surface. */
export const TEROS_VAULT_PROCESS = {
  steps: ["seal", "office_hours", "checks", "crit", "fold", "pinup"] as const,
  copy: "Seal → Office Hours → Checks → Crit → Fold → Pinup.",
  layer: "TEROS",
  changesCurrentOnFoldOnly: true,
} as const;

/** Engineering invariants (requirements). */
export const VAULT_INVARIANTS = [
  "Every Sheet belongs to exactly one Vault.",
  "A Sheet does not require a Thread.",
  "A Thread may relate to multiple Sheets (when built).",
  "A Sheet may participate in multiple Threads (when built).",
  "Every Seal belongs to one Sheet.",
  "A Seal is immutable after creation (state bytes; metadata rules in SEAL_IMMUTABILITY).",
  "Every Sheet has at most one Current Seal at a time.",
  "Historical Seals remain recoverable.",
  "Returning to historical work creates new history; later history is not erased.",
  "Paths preserve alternative futures.",
  "Chronicle must work without Echo.",
  "Echo increases Chronicle resolution through Moments.",
  "Chronicle is visual-first, not text-first.",
  "PinUp references work; it does not duplicate it.",
  "Trace references a specific visual state; not a top-level container.",
  "Crit never automatically changes Current.",
  "Fold never overwrites a previous Seal.",
  "Vault identity is based on immutable vault_id, not display name.",
  "Heavy source data is referenced per Seal, not duplicated (OOO/GOS).",
  "Mixed projects supported: geometry + code + media (sheet_kind).",
  "Line (Crit Line, Vault Line) is not Vault Thread.",
  "Git is existing industry software; Aba does not reimplement git.",
  "GOS is Aba-built geometry versioning that borrows OOO and aligns with git.",
  "TEROS (TV) is the unified flow on existing git + GOS.",
  "OOO host models are Echo, ORWD, Mist, Inum, Trace (Core). II.I and Line are social.",
] as const;

/** Identity map across hosts. */
export const VAULT_IDENTITY = {
  canonical: "vault_id (ooo_vault_links.vault_id, proj_* or future V_* )",
  webInternal: "projects.id (UUID FK)",
  rule: "One canonical vault_id across Rhino, Core, Desk, and web. Web UUID is internal.",
  name: "Display title only; rename anytime.",
  vaultHome: "Optional linked folder (.tv/vault.json). Folder is not the Vault. Legacy .ooo still read.",
} as const;

export type VaultCoreModelPayload = ReturnType<typeof buildVaultCoreModelPayload>;

/** JSON-safe payload for engine-manifest, Desktop, and tooling. */
export function buildVaultCoreModelPayload() {
  return {
    schema: "vault_core_model_v1",
    tagline: ESI_VAULT_TAGLINE,
    stack: VAULT_STACK.map((layer) => ({ ...layer })),
    ooo_host_models: OOO_HOST_MODELS.map((m) => ({ ...m })),
    social_surfaces: SOCIAL_SURFACES.map((s) => ({ ...s })),
    objects: { ...VAULT_OBJECTS },
    seal_immutability: { ...SEAL_IMMUTABILITY },
    line_vs_thread: { ...LINE_VS_THREAD },
    teros_process: { ...TEROS_VAULT_PROCESS },
    echo_sheet_bind: echoSheetBindPayload(),
    invariants: [...VAULT_INVARIANTS],
    identity: { ...VAULT_IDENTITY },
  };
}
