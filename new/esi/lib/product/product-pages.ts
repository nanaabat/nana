/**
 * Public product story pages — ECHO, ORWRD, INUM, MIST.
 * Apple product-page rhythm inside the ESI landing chrome.
 */

import { ESI_DESK } from "@/lib/copy/brand";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";

export type ProductSlug = "echo" | "orwrd" | "inum" | "mist";

export type ProductChapter = {
  id: string;
  strong: string;
  soft: string;
  body: string;
  visual: "timeline" | "branch" | "dial" | "restore" | "compare" | "anywhere" | "collab" | "cad";
};

export type ProductPillar = {
  id: string;
  title: string;
  body: string;
  linkLabel: string;
  linkHref: string;
};

export type ProductHero = {
  hook: string;
  lede: string;
  visualCaption: string;
  visual: ProductChapter["visual"];
  /** Short axis label shown under the brand */
  axis: string;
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
  subhead: string;
  hero: ProductHero;
  chapters: ProductChapter[];
  pillarsTitle: string;
  pillars: ProductPillar[];
  closing: ProductClosing;
};

export const PRODUCT_SLUGS: ProductSlug[] = ["echo", "orwrd", "inum", "mist"];

export const productPages: Record<ProductSlug, ProductPageData> = {
  echo: {
    slug: "echo",
    name: "Echo",
    subhead: "Past → present. Every save becomes a moment you can return to.",
    hero: {
      axis: "Past → present",
      hook: "Your work, remembered.",
      lede: "Echo captures every meaningful save as a moment on one timeline. Branch. Merge. Land any checkpoint — without losing the line from past to present.",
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
        id: "line",
        strong: "Past to present.",
        soft: "Always in order.",
        body: "Every moment stays on the Chronicle. Branch when you explore. Merge when you’re ready. The line from then to now stays readable.",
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
    subhead: "Present → future. Carry work forward from where you are — with suggestions.",
    hero: {
      axis: "Present → future",
      hook: "The next version, already in motion.",
      lede: "Orwrd takes you from the present into what comes next. Inherit a moment. Get suggestions for the next build. Rejoin the trunk — or fork with license and attribution.",
      visualCaption: "Inherit · present → future",
      visual: "branch",
    },
    chapters: [
      {
        id: "inherit",
        strong: "From where you are.",
        soft: "Not from zero.",
        body: "Start from any Echo checkpoint on the present line. Form, materials, and intent come with you — so the next build is a continuation, not a blank page.",
        visual: "branch",
      },
      {
        id: "suggest",
        strong: "Suggestions for what’s next.",
        soft: "You stay in control.",
        body: "Orwrd proposes directions for the next build. Explore a risky idea without touching the live trunk. Both paths stay until you decide.",
        visual: "compare",
      },
      {
        id: "forward",
        strong: "Present to future.",
        soft: "Rejoin or fork.",
        body: "Merge when the direction is clear. Or publish a fork with license and attribution — lineage that travels with the work into the future.",
        visual: "restore",
      },
    ],
    pillarsTitle: "What Orwrd holds",
    pillars: [
      {
        id: "inherit",
        title: "Inherit",
        body: "Carry intent forward from any present moment — then build toward the future.",
        linkLabel: "See Echo",
        linkHref: "/product/echo",
      },
      {
        id: "suggest",
        title: "Suggestions",
        body: "Guided next steps for the build ahead — explore without erasing the live line.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
      {
        id: "fork",
        title: "Rejoin & fork",
        body: "Come back to the trunk, or publish a direction with terms and attribution.",
        linkLabel: "Read docs",
        linkHref: "/docs",
      },
    ],
    closing: {
      title: "Move into the future.",
      body: "Pick a present moment. Inherit it. Let Orwrd suggest what comes next.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Explore Echo", href: "/product/echo" },
    },
  },

  inum: {
    slug: "inum",
    name: "Inum",
    subhead: "Multiverse for CAD files — move across tools without manual export and re-open.",
    hero: {
      axis: "Multiverse · CAD",
      hook: "CAD without the export tax.",
      lede: "Inum is the multiverse for your CAD files. Move work across Rhino, AutoCAD, Illustrator, and more — without manually exporting and opening in the other app.",
      visualCaption: "Multiverse · no manual export",
      visual: "cad",
    },
    chapters: [
      {
        id: "handoff",
        strong: "Stop the save-and-open loop.",
        soft: "Keep the vault.",
        body: "Today, moving a model into drawings or layout means export, open, re-save, lose the thread. Inum keeps CAD files on one interconnected Chronicle — same vault, same dial.",
        visual: "cad",
      },
      {
        id: "multiverse",
        strong: "One project.",
        soft: "Many universes.",
        body: "Rhino ↔ Illustrator ↔ AutoCAD — and the rest of the folder. Scrub, compare, and restore across formats without building a parallel universe of dated exports.",
        visual: "compare",
      },
      {
        id: "restore",
        strong: "Land any checkpoint.",
        soft: "Across tools.",
        body: "When a version breaks in one app, restore the moment that still worked — files and previews come back together, not as orphaned exports.",
        visual: "dial",
      },
    ],
    pillarsTitle: "Where Inum reaches",
    pillars: [
      {
        id: "cad",
        title: "CAD & drawing apps",
        body: "Move across .3dm, .dwg, .ai, and related deliverables without the manual handoff ritual.",
        linkLabel: "Echo setup",
        linkHref: "/echo",
      },
      {
        id: "desk",
        title: ESI_DESK,
        body: "Pair a folder once. Desk commits from disk; Studio scrubs the interconnected Chronicle.",
        linkLabel: "Get Esi desk",
        linkHref: "/download/desktop",
      },
      {
        id: "studio",
        title: "Studio dial",
        body: "Scrub checkpoints across surfaces. Compare versions. Restore without re-exporting.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
    ],
    closing: {
      title: "Leave the export loop behind.",
      body: "Connect your CAD project. Let Inum keep the multiverse on one timeline.",
      primaryCta: { label: "Open Studio", href: "/studio" },
      secondaryCta: { label: "Begin", href: BEGIN_PATH },
    },
  },

  mist: {
    slug: "mist",
    name: "Mist",
    subhead: "Collaboration on the same file — see updates live, without emailing versions.",
    hero: {
      axis: "Collaboration",
      hook: "Work on the same file.",
      lede: "Mist is how teams collaborate in Esi. Alex updates the file. You see it right away — in the same window. No emailing finals back and forth.",
      visualCaption: "Together · same vault",
      visual: "collab",
    },
    chapters: [
      {
        id: "same-file",
        strong: "Same file.",
        soft: "Same moment.",
        body: "Mist keeps collaborators on one vault timeline. When someone saves, the Chronicle updates — so review and create stay in sync.",
        visual: "collab",
      },
      {
        id: "review",
        strong: "Review without the ping-pong.",
        soft: "Comment on the moment.",
        body: "Point at a checkpoint. Share the line. Feedback lands on the work itself — not in a buried email thread of attachments.",
        visual: "compare",
      },
      {
        id: "together",
        strong: "Branch together.",
        soft: "Merge when ready.",
        body: "Explore in parallel with Orwrd. Capture with Echo. Mist keeps the team on the same Chronicle so collaboration doesn’t fracture the line.",
        visual: "anywhere",
      },
    ],
    pillarsTitle: "How Mist collaborates",
    pillars: [
      {
        id: "live",
        title: "Live on the vault",
        body: "Teammates see the same History. Updates land as moments — not as renamed attachments.",
        linkLabel: "Begin",
        linkHref: BEGIN_PATH,
      },
      {
        id: "review",
        title: "Shared review",
        body: "Jump to any moment together. Compare versions. Decide on the trunk.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
      {
        id: "line",
        title: "With Echo & Orwrd",
        body: "Capture and branch stay intact while Mist keeps people on the same line.",
        linkLabel: "See Echo",
        linkHref: "/product/echo",
      },
    ],
    closing: {
      title: "Collaborate on the line.",
      body: "Invite your team. Work on the same file. Keep every moment shared.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Open Studio", href: "/studio" },
    },
  },
};

export function getProductPage(slug: string): ProductPageData | null {
  if (slug === "tinum") return productPages.inum;
  if (slug === "echo" || slug === "orwrd" || slug === "inum" || slug === "mist") {
    return productPages[slug];
  }
  return null;
}
