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
    | "suggest";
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
    subhead: "Past → present. A save becomes a moment you can return to on the timeline.",
    hero: {
      axis: "Past → present",
      hook: "Your work, remembered.",
      lede: "Starting over after a lost save or a buried folder. Echo records meaningful saves as moments on one timeline. Branch. Merge. Land a checkpoint. Collaborate on the line from past to present, the first step toward design memory more people can reach.",
      visualCaption: "History · past → present",
      visual: "timeline",
    },
    chapters: [
      {
        id: "capture",
        strong: "It just remembers.",
        soft: "You keep creating.",
        body: "Connect a project once. As you save, Echo fills History in the background, sandboxed to your vault. No second workflow. No “remember to commit.” Less restarting from zero when something goes wrong.",
        visual: "anywhere",
      },
      {
        id: "ooo",
        strong: "Built on OOO.",
        soft: "Memory, not a second app.",
        body: "OOO is the memory infrastructure under Echo: Vault, Chronicle, Jump, and Commit. Echo is how you feel that memory. Saves become moments. History stays sandboxed to your vault, built to bring design closer to everyone.",
        visual: "ooo",
      },
      {
        id: "return",
        strong: "Last Tuesday.",
        soft: "Right there.",
        body: "When a client asks for an earlier version, you don’t dig through folders or rebuild from scratch. You land the moment: form, materials, and intent. Then keep moving forward.",
        visual: "dial",
      },
      {
        id: "mist",
        strong: "Mist lives in Echo.",
        soft: "Same file. Same vault.",
        body: "Mist is Echo’s collaboration layer, not a separate product silo. When a teammate saves, the moment lands on the same Chronicle you already scrub. Live on one vault. Collaborate across design without emailed finals.",
        visual: "collab",
      },
      {
        id: "line",
        strong: "Past to present.",
        soft: "Kept in order.",
        body: "Moments stay on the Chronicle. Branch when you explore. Merge when you’re ready. The line from then to now stays readable, so the community building on Esi can keep working from what came before.",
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
      body: "Open a vault. Connect a project. Let the next save become a moment you can return to, with Mist on the same line, and a community taking the first step toward design for all.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Open Studio", href: "/studio" },
    },
  },

  orwrd: {
    slug: "orwrd",
    name: "Orwrd",
    subhead: "Present → future. Carry work forward from where you are, instead of a blank restart.",
    hero: {
      axis: "Present → future",
      hook: "Stuck on the next move in design.",
      lede: "Orwrd is there to help. Inherit where you are, get suggestions for the next build, then rejoin the trunk or fork with attribution, so collaboration keeps moving forward without starting from a blank page.",
      visualCaption: "Inherit · present → future",
      visual: "branch",
    },
    chapters: [
      {
        id: "inherit",
        strong: "From where you are.",
        soft: "Not from zero.",
        body: "Start from any Echo checkpoint on the present line. Form, materials, and intent come with you, so the next build is a continuation, not a blank page, and not the frustration of restarting.",
        visual: "anywhere",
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
        body: "OOO intelligence can suggest autocomplete from patterns in your history. It proposes directions that fit how you already work, while you stay in control of every choice. Features may change during beta.",
        visual: "suggest",
      },
      {
        id: "forward",
        strong: "Present to future.",
        soft: "Rejoin or fork.",
        body: "Merge when the direction is clear. Or publish a fork with attribution so lineage can travel with the work.",
        visual: "dial",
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
        id: "fork",
        title: "Rejoin & fork",
        body: "Come back to the trunk, or publish a direction with terms and attribution.",
        linkLabel: "Read docs",
        linkHref: "/docs",
      },
    ],
    closing: {
      title: "Move into the future.",
      body: "Pick a present moment. Inherit it. Let Orwrd and OOO intelligence suggest what comes next, while keeping the design you already have in view.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Explore Echo", href: "/product/echo" },
    },
  },

  inum: {
    slug: "inum",
    name: "Inum",
    subhead: "Multiverse for CAD files. Move across tools while keeping the thread, instead of restarting the handoff.",
    hero: {
      axis: "Multiverse · CAD",
      hook: "Minimize one. Dock another. Export. Switch.",
      lede: "Too many CAD tools to keep track of, and the same dance every time you move work between them. Yeah, we feel that way too. Inum is the multiverse for your CAD files: Rhino, AutoCAD, Illustrator, and more on one timeline, so the design isn’t trapped in a pile of dated exports.",
      visualCaption: "Multiverse · fewer export loops",
      visual: "cad",
    },
    chapters: [
      {
        id: "handoff",
        strong: "Stop the save-and-open loop.",
        soft: "Keep the vault.",
        body: "Minimize. Dock. Export. Select. Open the next app. Today, moving a model into drawings or layout means that ritual, then restart the handoff. Inum keeps CAD files on one interconnected Chronicle: same vault, same dial.",
        visual: "cad",
      },
      {
        id: "multiverse",
        strong: "One project.",
        soft: "Many universes.",
        body: "Rhino ↔ Illustrator ↔ AutoCAD, and the rest of the folder. Scrub, compare, and restore across formats without building a parallel universe of dated exports.",
        visual: "compare",
      },
      {
        id: "restore",
        strong: "Land a checkpoint.",
        soft: "Across tools.",
        body: "When a version breaks in one app, restore the moment that still worked. Files and previews come back together, not as orphaned exports, so design stays accessible across the stack.",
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
      body: "Connect your CAD project. Let Inum keep the multiverse on one timeline, so you collaborate across tools without restarting the handoff.",
      primaryCta: { label: "Open Studio", href: "/studio" },
      secondaryCta: { label: "Begin", href: BEGIN_PATH },
    },
  },

  mist: {
    slug: "mist",
    name: "Mist",
    subhead: "Part of Echo. Collaboration across design on the same file, live on one vault.",
    hero: {
      axis: "Inside Echo · collaboration",
      hook: "Work on the same file.",
      lede: "Mist is Echo’s collaboration layer. The pain is emailed finals, overwritten folders, and restarting when someone else’s version wins. When a teammate updates the file, their save can land on the same Chronicle you scrub. So teams can collaborate on one line instead of restarting from scattered copies.",
      visualCaption: "Mist · lives in Echo",
      visual: "collab",
    },
    chapters: [
      {
        id: "same-file",
        strong: "Same file.",
        soft: "Same Echo moment.",
        body: "Mist keeps collaborators on Echo’s vault timeline. When someone saves, the Chronicle updates, so review and create stay in sync. Collaboration across design without fracturing the work.",
        visual: "collab",
      },
      {
        id: "review",
        strong: "Review without the ping-pong.",
        soft: "Comment on the moment.",
        body: "Point at a checkpoint. Share the line. Feedback lands on the work itself, not in a buried email thread of attachments you have to rebuild from.",
        visual: "compare",
      },
      {
        id: "together",
        strong: "Branch together.",
        soft: "Merge when ready.",
        body: "Explore in parallel with Orwrd. Capture with Echo. Mist keeps the team on the same Chronicle, so collaboration doesn’t fracture the line. And the community building here takes design one step closer to everyone.",
        visual: "anywhere",
      },
    ],
    pillarsTitle: "How Mist collaborates",
    pillars: [
      {
        id: "echo",
        title: "Part of Echo",
        body: "Mist is not a separate silo. It rides Echo’s History so teammates share the same past → present line.",
        linkLabel: "See Echo",
        linkHref: "/product/echo",
      },
      {
        id: "live",
        title: "Live on the vault",
        body: "Invite up to five teammates on beta. Two can mutate one document live; everyone else observes. Commits still land as Chronicle moments on your branch or main.",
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
    ],
    closing: {
      title: "Collaborate on Echo’s line.",
      body: "Invite your team (up to five on beta). Link or pull the vault. Share a live canvas with one teammate, or commit versions so the whole team sees durable changes on one Chronicle.",
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: "Explore Echo", href: "/product/echo" },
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
