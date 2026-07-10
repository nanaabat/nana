/**
 * Public product story pages: ECHO, ORWRD, INUM, MIST.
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
  visual:
    | "timeline"
    | "branch"
    | "dial"
    | "restore"
    | "compare"
    | "anywhere"
    | "collab"
    | "cad"
    | "ooo"
    | "model"
    | "suggest"
    | "design"
    | "build"
    | "fork";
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
      lede: "Echo captures every meaningful save as a moment on one timeline. Branch. Merge. Land any checkpoint without losing the line from past to present.",
      visualCaption: "History · past → present",
      visual: "timeline",
    },
    chapters: [
      {
        id: "capture",
        strong: "It just remembers.",
        soft: "You keep creating.",
        body: "Connect a project once. As you save, Echo fills History in the background, sandboxed to your vault. No second workflow. No “remember to commit.”",
        visual: "anywhere",
      },
      {
        id: "ooo",
        strong: "Built on OOO.",
        soft: "Memory, not a second app.",
        body: "OOO is the memory infrastructure under Echo: Vault, Chronicle, Jump, and Commit. Echo is how you feel that memory. Saves become moments. History stays sandboxed to your vault.",
        visual: "ooo",
      },
      {
        id: "return",
        strong: "Last Tuesday.",
        soft: "Right there.",
        body: "When a client asks for an earlier version, you don’t dig through folders. You land the moment: form, materials, and intent. Then keep moving forward.",
        visual: "dial",
      },
      {
        id: "mist",
        strong: "Mist lives in Echo.",
        soft: "Same file. Same vault.",
        body: "Mist is Echo’s collaboration layer, not a separate product silo. When a teammate saves, the moment lands on the same Chronicle you already scrub. Live on one vault. No emailed finals.",
        visual: "collab",
      },
      {
        id: "line",
        strong: "Past to present.",
        soft: "Always in order.",
        body: "Every moment stays on the Chronicle. Branch when you explore. Merge when you’re ready. The line from then to now stays readable.",
        visual: "branch",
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
        body: "Connect a project and Echo fills History as you save, with no second workflow to maintain.",
        linkLabel: "How it works",
        linkHref: "/docs",
      },
      {
        id: "mist",
        title: "Mist",
        body: "Collaboration inside Echo. Teammates share the same History and see updates as moments on one vault.",
        linkLabel: "About Mist",
        linkHref: "/product/mist",
      },
      {
        id: "ooo",
        title: "OOO",
        body: "The engine under Echo. Vault, Chronicle, Jump, and Commit primitives that keep design memory durable.",
        linkLabel: "Read docs",
        linkHref: "/docs",
      },
    ],
    closing: {
      title: "Begin with the past.",
      body: "Open a vault. Connect a project. Let the next save become a moment, with Mist on the same line.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Open Studio", href: "/studio" },
    },
  },

  orwrd: {
    slug: "orwrd",
    name: "Orwrd",
    subhead: "Present → future. Carry work forward from where you are, with suggestions.",
    hero: {
      axis: "Present → future",
      hook: "The next version, already in motion.",
      lede: "Orwrd takes you from the present into what comes next. Inherit a moment. Get suggestions for the next build. Rejoin the trunk, or fork with license and attribution.",
      visualCaption: "Rhino · building the next form",
      visual: "design",
    },
    chapters: [
      {
        id: "inherit",
        strong: "From where you are.",
        soft: "Not from zero.",
        body: "Start from any Echo checkpoint on the present line. Form, materials, and intent come with you, so the next build is a continuation, not a blank page.",
        visual: "build",
      },
      {
        id: "model",
        strong: "Echo plus the Orwrd model.",
        soft: "Memory aimed forward.",
        body: "Orwrd is Echo plus the Orwrd model: the same vault memory, pointed at what comes next. You keep the present line, then build toward the future without starting over.",
        visual: "model",
      },
      {
        id: "suggest",
        strong: "OOO intelligence.",
        soft: "Autocomplete from your past.",
        body: "OOO intelligence learns from your history and helps with autocomplete. It proposes directions that fit how you already work, while you stay in control of every choice.",
        visual: "suggest",
      },
      {
        id: "forward",
        strong: "Present to future.",
        soft: "Rejoin or fork.",
        body: "Merge when the direction is clear. Or publish a fork with license and attribution: lineage that travels with the work into the future. Mist is included here too: teammates stay on the same Chronicle while you move forward.",
        visual: "fork",
      },
    ],
    pillarsTitle: "What Orwrd holds",
    pillars: [
      {
        id: "inherit",
        title: "Inherit",
        body: "Carry intent forward from any Echo moment, then build toward the future.",
        linkLabel: "See Echo",
        linkHref: "/product/echo",
      },
      {
        id: "model",
        title: "Echo + Orwrd model",
        body: "Orwrd is Echo plus the Orwrd model: vault memory aimed at the next build, not a blank page.",
        linkLabel: "About Echo",
        linkHref: "/product/echo",
      },
      {
        id: "ooo",
        title: "OOO intelligence",
        body: "Learns from your past so autocomplete and suggestions fit how you already work.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
      },
      {
        id: "mist",
        title: "Mist inside Orwrd",
        body: "Collaboration is included. Mist keeps the team on the same vault while Orwrd aims the next build.",
        linkLabel: "About Mist",
        linkHref: "/product/mist",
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
      body: "Pick a present moment. Inherit it. Let Orwrd and OOO intelligence suggest what comes next.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Explore Echo", href: "/product/echo" },
    },
  },

  inum: {
    slug: "inum",
    name: "Inum",
    subhead: "Multiverse for CAD files. Move across tools without manual export and re-open.",
    hero: {
      axis: "Multiverse · CAD",
      hook: "CAD without the export tax.",
      lede:
        "Inum is the multiverse for your CAD files. Echo holds the past. Orwrd aims the next build. OOO is the system underneath: multitask across surfaces, and jump between universes, without manually exporting and opening in the other app.",
      visualCaption: "Echo · Orwrd · OOO · one vault",
      visual: "cad",
    },
    chapters: [
      {
        id: "handoff",
        strong: "Stop the save-and-open loop.",
        soft: "Keep the vault.",
        body: "Today, moving a model into drawings or layout means export, open, re-save, lose the thread. Inum keeps CAD files on Echo’s Chronicle: same vault, same dial, so Rhino, AutoCAD, and Illustrator stay on one line.",
        visual: "cad",
      },
      {
        id: "multiverse",
        strong: "One project.",
        soft: "Many universes.",
        body: "OOO is the form that lets you multitask and move between universes. Rhino ↔ Illustrator ↔ AutoCAD stay linked. Orwrd can carry a moment forward in any surface. Scrub, compare, and restore without a parallel folder of dated exports.",
        visual: "compare",
      },
      {
        id: "restore",
        strong: "Land any checkpoint.",
        soft: "Across tools.",
        body: "When a version breaks in one app, land the Echo moment that still worked. Files and previews come back together across the multiverse, not as orphaned exports. Mist is included in Inum too: collaborators stay on the same CAD line while you jump universes.",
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
        linkHref: "/product/echo",
      },
      {
        id: "ooo",
        title: "OOO · multiverse system",
        body: "The engine under Inum: multitask across tools, jump between universes, keep Echo memory and Orwrd forward motion on one vault.",
        linkLabel: "About Echo",
        linkHref: "/product/echo",
      },
      {
        id: "mist",
        title: "Mist inside Inum",
        body: "Collaboration rides with the multiverse. Mist keeps the team on one Chronicle while CAD files move across tools.",
        linkLabel: "About Mist",
        linkHref: "/product/mist",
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
      body: "Connect your CAD project. Let Echo, Orwrd, and OOO keep the multiverse on one timeline.",
      primaryCta: { label: "Open Studio", href: "/studio" },
      secondaryCta: { label: "Begin", href: BEGIN_PATH },
    },
  },

  mist: {
    slug: "mist",
    name: "Mist",
    subhead: "Collaboration on the same file, live on one vault.",
    hero: {
      axis: "Collaboration",
      hook: "Work on the same file.",
      lede: "Mist is how teams collaborate in Esi. Alex updates the file. You see it right away, in the same window. No emailing finals back and forth.",
      visualCaption: "Together · same vault",
      visual: "collab",
    },
    chapters: [
      {
        id: "same-file",
        strong: "Same file.",
        soft: "Same moment.",
        body: "Mist keeps collaborators on one vault timeline. When someone saves, the Chronicle updates, so review and create stay in sync. OOO is the system underneath that makes that shared line possible.",
        visual: "collab",
      },
      {
        id: "ooo",
        strong: "Built on OOO.",
        soft: "The collaboration system.",
        body: "OOO is the form of memory and presence that lets collaboration happen: one vault, one Chronicle, shared jumps and commits. Mist is how people feel that system, live, together, on the same file.",
        visual: "ooo",
      },
      {
        id: "review",
        strong: "Review without the ping-pong.",
        soft: "Comment on the moment.",
        body: "Point at a checkpoint. Share the line. Feedback lands on the work itself, not in a buried email thread of attachments.",
        visual: "compare",
      },
      {
        id: "together",
        strong: "Inside Echo, Orwrd, and Inum.",
        soft: "Not a separate silo.",
        body: "Mist is included in Echo, Orwrd, and Inum. Capture with Echo. Branch forward with Orwrd. Move across CAD with Inum. Mist keeps the team on the same Chronicle so collaboration doesn’t fracture the line.",
        visual: "anywhere",
      },
    ],
    pillarsTitle: "How Mist collaborates",
    pillars: [
      {
        id: "live",
        title: "Live on the vault",
        body: "Teammates see the same History. Updates land as moments, not as renamed attachments.",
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
        id: "suite",
        title: "With Echo, Orwrd & Inum",
        body: "Mist rides inside each product. Capture, forward motion, and CAD multiverse stay collaborative on one OOO-backed vault.",
        linkLabel: "See Echo",
        linkHref: "/product/echo",
      },
    ],
    closing: {
      title: "Collaborate on the line.",
      body: "Invite your team. Work on the same file. Keep every moment shared across Echo, Orwrd, and Inum.",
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
