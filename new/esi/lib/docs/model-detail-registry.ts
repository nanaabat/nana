/** Model detail pages grounded in lib/product/product-pages.ts (not LLM card chrome). */

import { productPages } from "@/lib/product/product-pages";
import { ESI_DESK } from "@/lib/copy/brand";

export type ModelDetailTocItem = { id: string; label: string };

export type ModelDetailDoc = {
  slug: string;
  displayTitle: string;
  toc?: ModelDetailTocItem[];
  modelId: string;
  contextWindow: string;
  maxContext: string;
  provider: string;
  capabilities: string[];
  speed: string;
  cost: string;
  intelligence: string;
  intro: string;
  strengths: string[];
  limitations: string[];
  tools: string[];
  pricing: {
    name: string;
    input: string;
    cacheWrite: string;
    cacheRead: string;
    output: string;
  };
  pricingRows?: Array<{
    name: string;
    input: string;
    cacheWrite: string;
    cacheRead: string;
    output: string;
  }>;
  pricingSectionLeads?: string[];
  pricingNote?: string;
  h1Variant?: "ai" | "composer";
};

const echo = productPages.echo;
const orwrd = productPages.orwrd;
const inum = productPages.inum;

export const MODEL_DETAIL_REGISTRY: Record<string, ModelDetailDoc> = {
  echo: {
    slug: "echo",
    displayTitle: echo.name,
    modelId: "echo",
    contextWindow: "Past → present",
    maxContext: "Full Chronicle",
    provider: "Esi",
    capabilities: ["Studio", ESI_DESK, "Rhino 7/8"],
    speed: "Background capture",
    cost: "Pro beta",
    intelligence: "Moment timeline",
    intro: echo.subhead,
    strengths: echo.chapters.map((c) => `${c.strong} ${c.soft}: ${c.body}`),
    limitations: [
      `${echo.name} via Doud for Rhino is a beta connector. Keep your usual local saves.`,
      "Rhino live capture requires Windows and Rhino 7 or 8; Studio works in the browser.",
    ],
    tools: echo.pillars.map((p) => p.title),
    pricing: {
      name: `${echo.name} (Pro beta)`,
      input: "-",
      cacheWrite: "-",
      cacheRead: "-",
      output: "-",
    },
    pricingSectionLeads: [
      `${echo.name} is included with Pro during beta (invite code). It is a product model, not a token-billed LLM.`,
    ],
    pricingNote: "Setup: /echo · Product: /product/echo · Billing: /billing",
    h1Variant: "ai",
    toc: [
      { id: "specs", label: "Focus" },
      { id: "strengths", label: "Capabilities" },
      { id: "limitations", label: "Notes" },
      { id: "tools", label: "Surfaces" },
      { id: "pricing", label: "Access" },
    ],
  },
  orwrd: {
    slug: "orwrd",
    displayTitle: orwrd.name,
    modelId: "orwrd",
    contextWindow: "Present → future",
    maxContext: "Full lineage",
    provider: "Esi",
    capabilities: ["Inherit", "Suggestions", "Rejoin", "Fork"],
    speed: "Interactive",
    cost: "Pro",
    intelligence: "Lineage",
    intro: orwrd.subhead,
    strengths: orwrd.chapters.map((c) => `${c.strong} ${c.soft}: ${c.body}`),
    limitations: [
      "Branch and merge availability follows your plan and workspace.",
      "Review license terms before publishing forks.",
    ],
    tools: orwrd.pillars.map((p) => p.title),
    pricing: {
      name: `${orwrd.name} (plan feature)`,
      input: "-",
      cacheWrite: "-",
      cacheRead: "-",
      output: "-",
    },
    pricingSectionLeads: [
      `${orwrd.name} is a product model for design lineage. Availability follows your plan.`,
    ],
    pricingNote: "Product: /product/orwrd",
    h1Variant: "ai",
    toc: [
      { id: "specs", label: "Focus" },
      { id: "strengths", label: "Capabilities" },
      { id: "limitations", label: "Notes" },
      { id: "tools", label: "Chapters" },
      { id: "pricing", label: "Access" },
    ],
  },
  inum: {
    slug: "inum",
    displayTitle: inum.name,
    modelId: "inum",
    contextWindow: "CAD multiverse",
    maxContext: "Cross-format vault",
    provider: "Esi",
    capabilities: ["CAD handoff", "Compare", "Restore"],
    speed: "Interactive",
    cost: "Pro",
    intelligence: "No manual export",
    intro: inum.subhead,
    strengths: inum.chapters.map((c) => `${c.strong} ${c.soft}: ${c.body}`),
    limitations: [
      "Connector coverage depends on which CAD apps you pair.",
      "Large vaults may take a moment before the first scrub feels instant.",
    ],
    tools: inum.pillars.map((p) => p.title),
    pricing: {
      name: `${inum.name} (plan feature)`,
      input: "-",
      cacheWrite: "-",
      cacheRead: "-",
      output: "-",
    },
    pricingSectionLeads: [
      `${inum.name} is the CAD multiverse. Move across tools without manual export and re-open.`,
    ],
    pricingNote: "Open Studio: /studio · Product: /product/inum",
    h1Variant: "ai",
    toc: [
      { id: "specs", label: "Focus" },
      { id: "strengths", label: "Capabilities" },
      { id: "limitations", label: "Notes" },
      { id: "tools", label: "Surfaces" },
      { id: "pricing", label: "Access" },
    ],
  },
};

export function getModelDetailDoc(slug: string): ModelDetailDoc | null {
  if (slug === "tinum") return MODEL_DETAIL_REGISTRY.inum ?? null;
  return MODEL_DETAIL_REGISTRY[slug] ?? null;
}
