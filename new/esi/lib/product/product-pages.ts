/**
 * Public product story pages: Rewind, Fast Forward, Preserve, Collaborate (slugs echo/orwrd/inum/mist).
 * Apple product-page rhythm inside the ESI landing chrome.
 */

import { ESI_DESK } from "@/lib/copy/brand";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { DOUD_MODEL_DISPLAY } from "@/lib/doud/model-display";
import { DOUDS_LABEL, DOUDS_PATH } from "@/lib/doud/doud-surface-nav";
import { DOOD_NAME } from "@/lib/ooo/dood";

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
    name: DOUD_MODEL_DISPLAY.echo,
    subhead: "Past → present. A save becomes a moment you can return to on the timeline.",
    hero: {
      axis: "Past → present",
      hook: "Your work, remembered.",
      lede: `Starting over after a lost save or a buried folder. ${DOUD_MODEL_DISPLAY.echo} records meaningful saves as moments on one timeline. Branch. Merge. Land a checkpoint. Work the line from past to present inside ${DOOD_NAME}, the first step toward design memory more people can reach.`,
      visualCaption: "History · past → present",
      visual: "timeline",
    },
    chapters: [
      {
        id: "capture",
        strong: "It just remembers.",
        soft: "You keep creating.",
        body: `Connect a project once. As you save, ${DOUD_MODEL_DISPLAY.echo} fills History in the background, sandboxed to your vault. No second workflow. No “remember to commit.” Less restarting from zero when something goes wrong.`,
        visual: "anywhere",
      },
      {
        id: "ooo",
        strong: "Built on OOO.",
        soft: "Memory, not a second app.",
        body: `OOO is the memory infrastructure under ${DOOD_NAME}: Vault, Chronicle, Jump, and Commit. ${DOUD_MODEL_DISPLAY.echo} is how you feel that memory. Saves become moments. History stays sandboxed to your vault, built to bring design closer to everyone.`,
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
        strong: `${DOUD_MODEL_DISPLAY.mist} pairs with ${DOUD_MODEL_DISPLAY.echo}.`,
        soft: "Same file. Same vault.",
        body: `${DOUD_MODEL_DISPLAY.mist} is its own model inside ${DOOD_NAME}. When a teammate saves on a shared vault, you can stay on one canvas. Add ${DOUD_MODEL_DISPLAY.mist} or OOO Setup when you want live collab; ${DOUD_MODEL_DISPLAY.echo} remains History and Land.`,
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
    pillarsTitle: `Where ${DOUD_MODEL_DISPLAY.echo} lives`,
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
        linkLabel: "Get Desk",
        linkHref: "/download/desktop",
      },
      {
        id: "connect",
        title: "Live capture",
        body: `Connect a project and ${DOUD_MODEL_DISPLAY.echo} fills History as you save, with no second workflow to maintain.`,
        linkLabel: "How it works",
        linkHref: "/docs",
      },
      {
        id: "mist",
        title: DOUD_MODEL_DISPLAY.mist,
        body: `Collaboration inside ${DOUD_MODEL_DISPLAY.echo}. Teammates share the same History and see updates as moments on one vault.`,
        linkLabel: `About ${DOUD_MODEL_DISPLAY.mist}`,
        linkHref: "/product/mist",
      },
      {
        id: "ooo",
        title: "OOO",
        body: `The engine under ${DOOD_NAME}. Vault, Chronicle, Jump, and Commit primitives that keep design memory durable.`,
        linkLabel: "Read docs",
        linkHref: "/docs",
      },
    ],
    closing: {
      title: "Begin with the past.",
      body: `Open ${DOUDS_LABEL}. Connect a project. Let the next save become a moment you can return to, with ${DOUD_MODEL_DISPLAY.mist} on the same line, and a community taking the first step toward design for all.`,
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: DOUDS_LABEL, href: DOUDS_PATH },
    },
  },

  orwrd: {
    slug: "orwrd",
    name: DOUD_MODEL_DISPLAY.orwrd,
    subhead: "Present → future. Carry work forward from where you are, instead of a blank restart.",
    hero: {
      axis: "Present → future",
      hook: "Stuck on the next move in design.",
      lede: `${DOUD_MODEL_DISPLAY.orwrd} is there to help. Inherit where you are, get suggestions for the next build, then rejoin the trunk or fork with attribution, so collaboration keeps moving forward without starting from a blank page.`,
      visualCaption: "Inherit · present → future",
      visual: "branch",
    },
    chapters: [
      {
        id: "inherit",
        strong: "From where you are.",
        soft: "Not from zero.",
        body: `Start from any ${DOUD_MODEL_DISPLAY.echo} checkpoint on the present line. Form, materials, and intent come with you, so the next build is a continuation, not a blank page, and not the frustration of restarting.`,
        visual: "anywhere",
      },
      {
        id: "model",
        strong: `${DOUD_MODEL_DISPLAY.echo} plus ${DOUD_MODEL_DISPLAY.orwrd}.`,
        soft: "Memory aimed forward.",
        body: `${DOUD_MODEL_DISPLAY.orwrd} is ${DOUD_MODEL_DISPLAY.echo} aimed forward: the same vault memory, pointed at what comes next. You keep the present line, then build toward the future without starting over.`,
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
    pillarsTitle: `What ${DOUD_MODEL_DISPLAY.orwrd} holds`,
    pillars: [
      {
        id: "inherit",
        title: "Inherit",
        body: `Carry intent forward from any ${DOUD_MODEL_DISPLAY.echo} moment, then build toward the future.`,
        linkLabel: `See ${DOUD_MODEL_DISPLAY.echo}`,
        linkHref: "/product/echo",
      },
      {
        id: "model",
        title: `${DOUD_MODEL_DISPLAY.echo} + ${DOUD_MODEL_DISPLAY.orwrd}`,
        body: `${DOUD_MODEL_DISPLAY.orwrd} is vault memory aimed at the next build, not a blank page.`,
        linkLabel: `About ${DOUD_MODEL_DISPLAY.echo}`,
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
      body: `Pick a present moment. Inherit it. Let ${DOUD_MODEL_DISPLAY.orwrd} and OOO intelligence suggest what comes next, while keeping the design you already have in view.`,
      primaryCta: { label: "Begin", href: BEGIN_PATH },
      secondaryCta: { label: `Explore ${DOUD_MODEL_DISPLAY.echo}`, href: "/product/echo" },
    },
  },

  inum: {
    slug: "inum",
    name: DOUD_MODEL_DISPLAY.inum,
    subhead: "Multiverse for CAD files. Move across tools while keeping the thread, instead of restarting the handoff.",
    hero: {
      axis: "Multiverse · CAD",
      hook: "Minimize one. Dock another. Export. Switch.",
      lede: `Too many CAD tools to keep track of, and the same dance every time you move work between them. Yeah, we feel that way too. ${DOUD_MODEL_DISPLAY.inum} is the multiverse for your CAD files: Rhino, AutoCAD, Illustrator, and more on one timeline, so the design isn’t trapped in a pile of dated exports.`,
      visualCaption: "Multiverse · fewer export loops",
      visual: "cad",
    },
    chapters: [
      {
        id: "handoff",
        strong: "Stop the save-and-open loop.",
        soft: "Keep the vault.",
        body: `Minimize. Dock. Export. Select. Open the next app. Today, moving a model into drawings or layout means that ritual, then restart the handoff. ${DOUD_MODEL_DISPLAY.inum} keeps CAD files on one interconnected Chronicle: same vault, same dial.`,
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
    pillarsTitle: `Where ${DOUD_MODEL_DISPLAY.inum} reaches`,
    pillars: [
      {
        id: "cad",
        title: "CAD & drawing apps",
        body: "Move across .3dm, .dwg, .ai, and related deliverables without the manual handoff ritual.",
        linkLabel: `${DOUD_MODEL_DISPLAY.echo} setup`,
        linkHref: "/echo",
      },
      {
        id: "desk",
        title: ESI_DESK,
        body: "Pair a folder once. Desk commits from disk; Studio scrubs the interconnected Chronicle.",
        linkLabel: "Get Desk",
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
      body: `Connect your CAD project. Let ${DOUD_MODEL_DISPLAY.inum} keep the multiverse on one timeline, so you collaborate across tools without restarting the handoff.`,
      primaryCta: { label: "Open Studio", href: "/studio" },
      secondaryCta: { label: "Begin", href: BEGIN_PATH },
    },
  },

  mist: {
    slug: "mist",
    name: DOUD_MODEL_DISPLAY.mist,
    subhead: `Its own model inside ${DOOD_NAME}. Shared vault canvas across design; works alone or with ${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, and ${DOUD_MODEL_DISPLAY.inum}.`,
    hero: {
      axis: "Collaboration · shared canvas",
      hook: "Work on the same file.",
      lede: `${DOUD_MODEL_DISPLAY.mist} is the collaboration model for OOO inside ${DOOD_NAME}. The pain is emailed finals, overwritten folders, and restarting when someone else’s version wins. Shared canvas, linked parts, and live editing on one vault. Pair with ${DOUD_MODEL_DISPLAY.echo} for History, ${DOUD_MODEL_DISPLAY.orwrd} for forward, or run ${DOUD_MODEL_DISPLAY.mist} alone.`,
      visualCaption: `${DOUD_MODEL_DISPLAY.mist} · shared vault canvas`,
      visual: "collab",
    },
    chapters: [
      {
        id: "same-file",
        strong: "Same file.",
        soft: "Same vault.",
        body: `${DOUD_MODEL_DISPLAY.mist} keeps collaborators on a shared canvas. Link parts like a light shell over heavy work. When someone updates, others follow without emailed finals.`,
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
        strong: "Alone or with others.",
        soft: "Switch when ready.",
        body: `Run ${DOUD_MODEL_DISPLAY.mist} alone, or add ${DOUD_MODEL_DISPLAY.echo} and ${DOUD_MODEL_DISPLAY.orwrd} and switch inside CAD. ${DOUD_MODEL_DISPLAY.mist} does not require ${DOUD_MODEL_DISPLAY.echo}. OOO Setup installs every model you are entitled to in one download.`,
        visual: "anywhere",
      },
    ],
    pillarsTitle: `How ${DOUD_MODEL_DISPLAY.mist} collaborates`,
    pillars: [
      {
        id: "own",
        title: "Its own model",
        body: `${DOUD_MODEL_DISPLAY.mist} setup installs ${DOUD_MODEL_DISPLAY.mist} alone. Combine with ${DOUD_MODEL_DISPLAY.echo} or ${DOUD_MODEL_DISPLAY.orwrd} via the host model switcher when those are on this PC.`,
        linkLabel: `Set up ${DOUD_MODEL_DISPLAY.mist}`,
        linkHref: "/models/mist",
      },
      {
        id: "live",
        title: "Live on the vault",
        body: `Invite up to five teammates on beta. Two can mutate one document live; everyone else observes. Commits still land as Chronicle moments when ${DOUD_MODEL_DISPLAY.echo} is present.`,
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
      title: "Collaborate without the emailed final.",
      body: `Download ${DOUD_MODEL_DISPLAY.mist} setup, connect in CAD, open canvas. Add ${DOUD_MODEL_DISPLAY.echo} or ${DOUD_MODEL_DISPLAY.orwrd} when you want History or forward, or use OOO Setup for everything you are entitled to.`,
      primaryCta: { label: `Set up ${DOUD_MODEL_DISPLAY.mist}`, href: "/models/mist" },
      secondaryCta: { label: "OOO Setup", href: "/models/ooo" },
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
