/**
 * Public product story pages — ECHO, ORWRD, INUM.
 * Apple product-page rhythm: brand → hook → scenes → close.
 * Docs may read name, subhead, chapters, and pillars.
 */

import { ESI_DESK } from "@/lib/copy/brand";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";

export type ProductSlug = "echo" | "orwrd" | "inum";

export type ProductChapter = {
  id: string;
  /** Bold half of the Apple lead */
  strong: string;
  /** Muted continuation */
  soft: string;
  body: string;
  visual: "timeline" | "branch" | "dial" | "restore" | "compare" | "anywhere";
};

export type ProductPillar = {
  id: string;
  title: string;
  body: string;
  linkLabel: string;
  linkHref: string;
};

export type ProductHero = {
  /** One short line under the product name */
  hook: string;
  /** Soft supporting sentence */
  lede: string;
  visualCaption: string;
  visual: "timeline" | "branch" | "dial";
};

export type ProductClosing = {
  title: string;
  body: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
};

export type ProductPageData = {
  slug: ProductSlug;
  name: string;
  /** Short line for docs / metadata */
  subhead: string;
  hero: ProductHero;
  chapters: ProductChapter[];
  pillarsTitle: string;
  pillars: ProductPillar[];
  closing: ProductClosing;
};

export const PRODUCT_SLUGS: ProductSlug[] = ["echo", "orwrd", "inum"];

export const productPages: Record<ProductSlug, ProductPageData> = {
  echo: {
    slug: "echo",
    name: "Echo",
    subhead: "Every save becomes a moment you can return to — past to present, on one timeline.",
    hero: {
      hook: "Your work, remembered.",
      lede: "Echo turns every meaningful save into a moment. Branch. Merge. Land any checkpoint — without losing the line.",
      visualCaption: "History · past → present",
      visual: "timeline",
    },
    chapters: [
      {
        id: "capture",
        strong: "It just remembers.",
        soft: "You keep creating.",
        body: "Connect a project once. As you save, Echo fills History in the background — sandboxed to your vault. No second workflow. No “remember to commit.”",
        visual: "timeline",
      },
      {
        id: "return",
        strong: "Last Tuesday.",
        soft: "Right there.",
        body: "When a client asks for an earlier version, you don’t dig through folders. You land the moment — form, materials, and intent — then keep moving forward.",
        visual: "restore",
      },
      {
        id: "anywhere",
        strong: "Same History.",
        soft: "Everywhere you work.",
        body: "Studio in the browser. Desk on your machine. The dial matches. Review on one surface, create on another — the Chronicle is the same.",
        visual: "anywhere",
      },
    ],
    pillarsTitle: "Where Echo lives",
    pillars: [
      {
        id: "studio",
        title: "Studio",
        body: "Scrub the History dial in the browser. Jump to any past moment without leaving review.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
      {
        id: "desk",
        title: ESI_DESK,
        body: "Pair a project folder once. Desk watches saves and keeps the vault in sync.",
        linkLabel: "Get Esi desk",
        linkHref: "/download/desktop",
      },
      {
        id: "connect",
        title: "Live capture",
        body: "Connect a project and Echo fills History as you save — no second workflow to maintain.",
        linkLabel: "How it works",
        linkHref: "/docs",
      },
    ],
    closing: {
      title: "Begin with the past.",
      body: "Open a vault. Connect a project. Let the next save become a moment.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Open Studio", href: "/studio" },
    },
  },

  orwrd: {
    slug: "orwrd",
    name: "Orwrd",
    subhead: "From where you are — to what comes next. Inherit, explore, rejoin, or fork.",
    hero: {
      hook: "The next version, already in motion.",
      lede: "Orwrd carries work forward from any moment. Inherit intent. Explore a direction. Rejoin the trunk — or fork with license and attribution.",
      visualCaption: "Inherit · present → future",
      visual: "branch",
    },
    chapters: [
      {
        id: "inherit",
        strong: "Start from somewhere.",
        soft: "Never from zero.",
        body: "Pick any Echo checkpoint. Form, materials, and intent come with you. The next build isn’t a blank page — it’s a continuation.",
        visual: "branch",
      },
      {
        id: "explore",
        strong: "Try the bold idea.",
        soft: "Keep the safe one.",
        body: "Peel off a line. Explore without touching the live trunk. Both paths stay until you decide — nothing silent gets overwritten.",
        visual: "compare",
      },
      {
        id: "rejoin",
        strong: "Come back together.",
        soft: "Or go further alone.",
        body: "Merge when the direction is clear. Or publish a fork with license and attribution on the branch edge — lineage that travels with the work.",
        visual: "restore",
      },
    ],
    pillarsTitle: "What Orwrd holds",
    pillars: [
      {
        id: "inherit",
        title: "Inherit",
        body: "Carry intent forward from any moment on the Chronicle — then build from there.",
        linkLabel: "See Echo",
        linkHref: "/product/echo",
      },
      {
        id: "rejoin",
        title: "Rejoin",
        body: "Bring an explore line back to the trunk. Both histories remain readable.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
      {
        id: "fork",
        title: "Fork & license",
        body: "Publish a direction with terms and attribution — so shared work stays accountable.",
        linkLabel: "Read docs",
        linkHref: "/docs",
      },
    ],
    closing: {
      title: "Carry the work forward.",
      body: "Pick a moment. Inherit it. Explore. Rejoin when you’re ready.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Explore Echo", href: "/product/echo" },
    },
  },

  inum: {
    slug: "inum",
    name: "Inum",
    subhead: "One Chronicle across surfaces and tools — scrub, compare, restore. No handoff tax.",
    hero: {
      hook: "Every surface. One timeline.",
      lede: "Inum is the interconnect. Scrub the dial. Compare versions. Restore a checkpoint — across Studio, desk, and the tools already on your machine.",
      visualCaption: "Dial · multi-universe",
      visual: "dial",
    },
    chapters: [
      {
        id: "scrub",
        strong: "Move through time.",
        soft: "Not through folders.",
        body: "Drag or scroll through checkpoints. The viewport shows the work at every moment — sketch to launch, always in order.",
        visual: "dial",
      },
      {
        id: "compare",
        strong: "See what changed.",
        soft: "Then decide.",
        body: "Two versions side by side. Changes highlighted so you know what moved — then restore, branch, or keep exploring.",
        visual: "compare",
      },
      {
        id: "move",
        strong: "Change surfaces.",
        soft: "Keep the vault.",
        body: "Studio, desk, and connected tools feed the same Chronicle. No manual save-and-open loop just to move universes.",
        visual: "anywhere",
      },
    ],
    pillarsTitle: "Where Inum reaches",
    pillars: [
      {
        id: "studio",
        title: "Studio",
        body: "Scrub the spindle in the browser. Checkpoints orbit the dial — each mark a version.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
      {
        id: "desk",
        title: ESI_DESK,
        body: "Pair a folder once. Commit from desk. Chronicle updates instantly — no export-import ritual.",
        linkLabel: "Get Esi desk",
        linkHref: "/download/desktop",
      },
      {
        id: "echo",
        title: "Fed by Echo",
        body: "Moments from capture fill the dial. Orwrd branches from any mark. Inum is the interconnect.",
        linkLabel: "Explore Echo",
        linkHref: "/product/echo",
      },
    ],
    closing: {
      title: "Move without the handoff.",
      body: "Open Studio. Scrub. Compare. Restore. The same vault follows you.",
      primaryCta: { label: "Open Studio", href: "/studio" },
      secondaryCta: { label: "Begin", href: BEGIN_PATH },
    },
  },
};

export function getProductPage(slug: string): ProductPageData | null {
  // Legacy Tinum URL
  if (slug === "tinum") return productPages.inum;
  if (slug === "echo" || slug === "orwrd" || slug === "inum") {
    return productPages[slug];
  }
  return null;
}
