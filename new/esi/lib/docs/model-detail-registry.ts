/** Content for /docs/get-started/models-pricing/[slug] — Echo, Orwrd, Tinum. */

export type ModelDetailTocItem = { id: string; label: string };

export type ModelDetailDoc = {
  slug: string;
  /** Shown as main H1 */
  displayTitle: string;
  /** Right-rail TOC; defaults to Specs → Strengths → Limitations → Tools → Pricing. */
  toc?: ModelDetailTocItem[];
  modelId: string;
  contextWindow: string;
  maxContext: string;
  provider: string;
  /** Short labels for capability icons */
  capabilities: string[];
  speed: string;
  cost: string;
  intelligence: string;
  intro: string;
  strengths: string[];
  limitations: string[];
  /** Tool names for accordion list */
  tools: string[];
  pricing: {
    name: string;
    input: string;
    cacheWrite: string;
    cacheRead: string;
    output: string;
  };
  /** Extra table rows after `pricing`. */
  pricingRows?: Array<{
    name: string;
    input: string;
    cacheWrite: string;
    cacheRead: string;
    output: string;
  }>;
  /** Replaces the default paragraph(s) before the pricing table. */
  pricingSectionLeads?: string[];
  pricingNote?: string;
  /** H1: muted product kicker; "composer" uses a cube mark. */
  h1Variant?: "ai" | "composer";
};

export const MODEL_DETAIL_REGISTRY: Record<string, ModelDetailDoc> = {
  echo: {
    slug: "echo",
    displayTitle: "Echo",
    modelId: "echo",
    contextWindow: "Vault timeline",
    maxContext: "Full Chronicle",
    provider: "Esi",
    capabilities: ["Rhino 7/8", "Studio sync", "Desk watch"],
    speed: "Background",
    cost: "Pro / beta",
    intelligence: "Geometry + intent",
    intro:
      "Echo records moment-by-moment model history while you work in Rhino — then opens the same timeline on the web. Install once, run OooConnect on a saved .3dm, and every save lands on your Chronicle.",
    strengths: [
      "One timeline across Rhino, Studio, and disk — History dial matches the vault id you connected in CAD.",
      "OooConnect binds a folder to a vault; moments fill as you save without manual pairing.",
      "Land any moment in Time Machine — geometry, materials, and intent from any checkpoint.",
    ],
    limitations: [
      "Echo is a beta connector. Keep your usual .3dm saves — cloud outages pause recording, not your file.",
      "Requires Windows and Rhino 7 or 8 for the CAD plugin path.",
    ],
    tools: ["OooConnect", "Echo Setup", "Studio History dial", "Esi desk folder watch", "Time Machine restore"],
    pricing: {
      name: "Echo (included with Pro)",
      input: "—",
      cacheWrite: "—",
      cacheRead: "—",
      output: "—",
    },
    pricingSectionLeads: [
      "Echo is a product model, not a token-billed LLM. Access follows your Esi plan and vault configuration.",
    ],
    pricingNote: "Confirm current plan limits in Billing & Plan. Product setup: /echo",
    h1Variant: "ai",
    toc: [
      { id: "specs", label: "Specs" },
      { id: "strengths", label: "Strengths" },
      { id: "limitations", label: "Limitations" },
      { id: "tools", label: "Surfaces" },
      { id: "pricing", label: "Access" },
    ],
  },
  orwrd: {
    slug: "orwrd",
    displayTitle: "Orwrd",
    modelId: "orwrd",
    contextWindow: "Parent → child",
    maxContext: "Full lineage",
    provider: "Esi",
    capabilities: ["Inherit", "Rejoin", "Fork"],
    speed: "Interactive",
    cost: "Pro",
    intelligence: "Lineage + license",
    intro:
      "Orwrd lets you branch without starting over. Inherit geometry and intent from any save, peel off to explore, rejoin the trunk — or fork with license and attribution.",
    strengths: [
      "Child to grandchild — nothing starts from zero; the spine shows how ideas descended.",
      "Published projects carry terms; forks keep citation baked into the branch.",
      "Fold both updates into one branch, or keep two lines open until you ship.",
    ],
    limitations: [
      "Merge and fork flows depend on vault modules enabled for your workspace.",
      "License terms on public forks should be reviewed before publishing.",
    ],
    tools: ["Inherit", "Rejoin", "Fork", "Lineage spine", "Merge room"],
    pricing: {
      name: "Orwrd (plan feature)",
      input: "—",
      cacheWrite: "—",
      cacheRead: "—",
      output: "—",
    },
    pricingSectionLeads: [
      "Orwrd is a product model for design lineage. Availability follows your plan and vault modules.",
    ],
    pricingNote: "Explore workflows on /product/orwrd",
    h1Variant: "ai",
    toc: [
      { id: "specs", label: "Specs" },
      { id: "strengths", label: "Strengths" },
      { id: "limitations", label: "Limitations" },
      { id: "tools", label: "Chapters" },
      { id: "pricing", label: "Access" },
    ],
  },
  tinum: {
    slug: "tinum",
    displayTitle: "Tinum",
    modelId: "tinum",
    contextWindow: "Chronicle dial",
    maxContext: "All saves",
    provider: "Esi",
    capabilities: ["Scrub", "Compare", "Restore"],
    speed: "Interactive",
    cost: "Pro",
    intelligence: "Version memory",
    intro:
      "Tinum is your time machine. Every save on the Chronicle — scrub backward, commit forward, restore without losing direction. One agent across Studio, desk, and the dial.",
    strengths: [
      "Drag or scroll through checkpoints; the viewport shows the model at every moment.",
      "Two versions side by side with changed surfaces highlighted.",
      "Phases stay ordered: SKETCH, BUILD, REFINE, LAUNCH.",
    ],
    limitations: [
      "Dial density depends on how often you commit or how Echo records saves.",
      "Large vaults may take a moment to index before the first scrub feels instant.",
    ],
    tools: ["Studio dial", "Compare", "Restore", "Esi desk commit", "Echo feed"],
    pricing: {
      name: "Tinum (plan feature)",
      input: "—",
      cacheWrite: "—",
      cacheRead: "—",
      output: "—",
    },
    pricingSectionLeads: [
      "Tinum is a product model for timeline scrubbing and restore. Access follows your Esi plan.",
    ],
    pricingNote: "Open Studio at /studio or read /product/tinum",
    h1Variant: "ai",
    toc: [
      { id: "specs", label: "Specs" },
      { id: "strengths", label: "Strengths" },
      { id: "limitations", label: "Limitations" },
      { id: "tools", label: "Surfaces" },
      { id: "pricing", label: "Access" },
    ],
  },
};

export function getModelDetailDoc(slug: string): ModelDetailDoc | null {
  return MODEL_DETAIL_REGISTRY[slug] ?? null;
}
