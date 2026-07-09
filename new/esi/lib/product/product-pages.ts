/**
 * Public Product pages — ECHO, ORWRD, TINUM, ENTERPRISE.
 * Lead with general creative-versioning story; CAD / tool specifics only in `worksWith`.
 */

import { ESI_DESK } from "@/lib/copy/brand";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";

export type ProductSlug = "echo" | "orwrd" | "tinum" | "enterprise";

export type ProductFeature = {
  id: string;
  title: string;
  body: string;
  linkLabel: string;
  linkHref: string;
  mockup: ProductMockupId;
};

export type ProductSurface = {
  id: string;
  title: string;
  body: string;
  linkLabel: string;
  linkHref: string;
  mockup: ProductMockupId;
};

export type ProductLifecycle = {
  id: string;
  title: string;
  body: string;
  linkLabel: string;
  linkHref: string;
  mockup: ProductMockupId;
};

export type ProductHighlight = {
  title: string;
  body: string;
  category: string;
  date: string;
};

/** Late-page tool / CAD detail — not used in hero or early sections. */
export type ProductWorksWith = {
  id: string;
  title: string;
  body: string;
  linkLabel?: string;
  linkHref?: string;
};

export type ProductMockupId =
  | "echo-hero"
  | "echo-rhino"
  | "echo-studio"
  | "echo-desk"
  | "echo-connect"
  | "echo-timeline"
  | "echo-restore"
  | "orwrd-hero"
  | "orwrd-inherit"
  | "orwrd-rejoin"
  | "orwrd-fork"
  | "orwrd-lineage"
  | "orwrd-license"
  | "orwrd-merge"
  | "tinum-hero"
  | "tinum-scrub"
  | "tinum-compare"
  | "tinum-phases"
  | "tinum-web"
  | "tinum-desk"
  | "tinum-restore"
  | "enterprise-hero"
  | "enterprise-org"
  | "enterprise-sso"
  | "enterprise-security"
  | "enterprise-support";

export type ProductPageData = {
  slug: ProductSlug;
  name: string;
  eyebrow: string;
  headline: string;
  subhead: string;
  primaryCta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  heroMockup: ProductMockupId;
  surfacesHeading: string;
  surfacesSub: string;
  surfaces: ProductSurface[];
  understandHeading: string;
  understandSub: string;
  features: ProductFeature[];
  lifecycleHeading: string;
  lifecycleSub: string;
  lifecycle: ProductLifecycle[];
  equippedHeading: string;
  equippedSub: string;
  equipped: ProductFeature[];
  extendHeading: string;
  extendSub: string;
  extend: ProductFeature[];
  worksWithHeading: string;
  worksWithSub: string;
  worksWith: ProductWorksWith[];
  highlights: ProductHighlight[];
  trustedLine: string;
};

export const PRODUCT_SLUGS: ProductSlug[] = ["echo", "orwrd", "tinum", "enterprise"];

const ENTERPRISE_WAITLIST = buildWaitlistPath("enterprise");

export const productPages: Record<ProductSlug, ProductPageData> = {
  echo: {
    slug: "echo",
    name: "ECHO",
    eyebrow: "Echo · Past → present",
    headline: "Past to present — with branching and merging.",
    subhead:
      "Echo records every meaningful moment as you work, then opens the same timeline anywhere you review. Branch, merge, and land any checkpoint without losing the line.",
    primaryCta: { label: "Begin", href: BEGIN_PATH },
    secondaryCta: { label: "Open Studio", href: "/studio" },
    heroMockup: "echo-hero",
    surfacesHeading: "Wherever you work",
    surfacesSub: "One timeline across the web, your machine, and the tools you already use.",
    surfaces: [
      {
        id: "studio",
        title: "Studio",
        body: "Scrub the same History dial in the browser. Jump to any past moment without leaving review.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
        mockup: "echo-studio",
      },
      {
        id: "desk",
        title: ESI_DESK,
        body: "Pair a project folder once. Desk watches saves and keeps the vault in sync.",
        linkLabel: "Get Esi desk",
        linkHref: "/download/desktop",
        mockup: "echo-desk",
      },
      {
        id: "connect",
        title: "Live capture",
        body: "Connect a project and Echo fills History as you save — no second workflow to maintain.",
        linkLabel: "How it works",
        linkHref: "/docs",
        mockup: "echo-connect",
      },
    ],
    understandHeading: "Past → present, with real lineage",
    understandSub: "Every moment stays ordered so branching and merging stay readable.",
    features: [
      {
        id: "timeline",
        title: "Moment timeline",
        body: "Each save becomes a moment on the Chronicle. Labels, diffs, and restore points stay in order.",
        linkLabel: "See Chronicle",
        linkHref: "/product/tinum",
        mockup: "echo-timeline",
      },
      {
        id: "branch",
        title: "Branch & merge",
        body: "Peel off a line, explore, then merge back — both paths stay. Nothing silent gets overwritten.",
        linkLabel: "Explore ORWRD",
        linkHref: "/product/orwrd",
        mockup: "echo-timeline",
      },
      {
        id: "restore",
        title: "Land any moment",
        body: "Return to form, materials, and intent from any checkpoint — then keep moving forward.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
        mockup: "echo-restore",
      },
    ],
    lifecycleHeading: "Spans the full creative loop",
    lifecycleSub: "From first sketch to final delivery — Echo stays on.",
    lifecycle: [
      {
        id: "plan",
        title: "Connect",
        body: "Sign in, link a project, and start capturing. History begins with the next save.",
        linkLabel: "Begin",
        linkHref: BEGIN_PATH,
        mockup: "echo-connect",
      },
      {
        id: "design",
        title: "Create",
        body: "Keep working in your tools. Echo records in the background — sandboxed to your vault.",
        linkLabel: "How it works",
        linkHref: "/docs",
        mockup: "echo-studio",
      },
      {
        id: "debug",
        title: "Branch · merge · scrub",
        body: "When something breaks or a client asks for last Tuesday, land that moment — or branch from it.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
        mockup: "echo-restore",
      },
    ],
    equippedHeading: "Equipped for real creative work",
    equippedSub: "Capture, sync, restore — without changing how you make.",
    equipped: [
      {
        id: "setup",
        title: "Simple setup",
        body: "Authorize once, connect a project, and History starts filling as you save.",
        linkLabel: "Get started",
        linkHref: BEGIN_PATH,
        mockup: "echo-connect",
      },
      {
        id: "sync",
        title: "Cloud sync",
        body: "Moments sync so Studio on any machine shows the same History dial.",
        linkLabel: "Studio",
        linkHref: "/studio",
        mockup: "echo-studio",
      },
      {
        id: "limits",
        title: "Your files stay yours",
        body: "Cloud pauses don’t break local work. Keep saving as usual — recording resumes when you’re back online.",
        linkLabel: "Usage limits",
        linkHref: "/legal/usage-limits",
        mockup: "echo-timeline",
      },
    ],
    extendHeading: "Extend the line",
    extendSub: "Same account across web, desk, and the rest of the product line.",
    extend: [
      {
        id: "orwrd",
        title: "ORWRD",
        body: "Present → future: complete the next build, with suggestions from any Echo moment.",
        linkLabel: "Explore ORWRD",
        linkHref: "/product/orwrd",
        mockup: "orwrd-inherit",
      },
      {
        id: "tinum",
        title: "TINUM",
        body: "Move across tools and surfaces without manual handoffs — one interconnected Chronicle.",
        linkLabel: "Explore TINUM",
        linkHref: "/product/tinum",
        mockup: "tinum-scrub",
      },
      {
        id: "enterprise",
        title: "ENTERPRISE",
        body: "Org-wide Chronicle, SSO, and dedicated support when the studio scales.",
        linkLabel: "Enterprise",
        linkHref: "/enterprise",
        mockup: "enterprise-org",
      },
    ],
    worksWithHeading: "Works with the tools you already use",
    worksWithSub: "Echo ships connectors and formats for CAD and design apps — details below.",
    worksWith: [
      {
        id: "rhino",
        title: "Rhino 7 & 8",
        body: "Install Echo once. Run OooConnect on a saved .3dm — every save lands on your Chronicle.",
        linkLabel: "Echo setup",
        linkHref: "/echo",
      },
      {
        id: "formats",
        title: "Common design formats",
        body: "Pair folders that hold .3dm, .dwg, .ai, and related deliverables. Desk watches saves; Studio shows the same vault.",
        linkLabel: "Formats",
        linkHref: "/#desktop",
      },
      {
        id: "desk-cad",
        title: ESI_DESK,
        body: "On Windows, Desk detects CAD saves and keeps the timeline growing without a second export step.",
        linkLabel: "Download desk",
        linkHref: "/download/desktop",
      },
    ],
    highlights: [
      {
        title: "Past → present with branching",
        body: "Echo keeps the line intact so you can branch, merge, and restore from any moment.",
        category: "Product",
        date: "Jun 2026",
      },
      {
        title: "History dial matches your vault",
        body: "OOO History on web mirrors the same project you connected on disk.",
        category: "Studio",
        date: "May 2026",
      },
      {
        title: "Desk watches project saves",
        body: "Pair once; Esi desk detects saves and keeps the timeline growing.",
        category: ESI_DESK,
        date: "Apr 2026",
      },
    ],
    trustedLine: "Built for teams that refuse to lose a version.",
  },

  orwrd: {
    slug: "orwrd",
    name: "ORWRD",
    eyebrow: "Orwrd · Present → future",
    headline: "Present to future — complete the build for you.",
    subhead:
      "ORWRD carries work forward from where you are: inherit intent, get suggestions for what comes next, then rejoin the trunk — or fork with license and attribution.",
    primaryCta: { label: "Begin", href: BEGIN_PATH },
    secondaryCta: { label: "See Inherit", href: "/#story-inherit" },
    heroMockup: "orwrd-hero",
    surfacesHeading: "Three chapters of lineage",
    surfacesSub: "Inherit from parent. Rejoin the trunk. Fork with license.",
    surfaces: [
      {
        id: "inherit",
        title: "Inherit",
        body: "Branch from any save on the parent line. Form, materials, and intent carry forward into the next build.",
        linkLabel: "See Inherit",
        linkHref: "/#story-inherit",
        mockup: "orwrd-inherit",
      },
      {
        id: "rejoin",
        title: "Suggestions → rejoin",
        body: "Explore a risky idea with guided next steps. Merge back when ready — nothing lost on either path.",
        linkLabel: "See Rejoin",
        linkHref: "/#story-rejoin",
        mockup: "orwrd-rejoin",
      },
      {
        id: "fork",
        title: "Fork",
        body: "Build on published work with a clear license. Your work stays protected. Theirs stays cited.",
        linkLabel: "See Fork",
        linkHref: "/#story-fork",
        mockup: "orwrd-fork",
      },
    ],
    understandHeading: "Complete the build — with suggestions",
    understandSub: "Every branch knows its parent. Attribution stays on the edge. Next steps stay visible.",
    features: [
      {
        id: "lineage",
        title: "Parent → child",
        body: "Child to grandchild, nothing starts from zero. The spine shows how ideas descended into the future.",
        linkLabel: "Chronicle",
        linkHref: "/product/tinum",
        mockup: "orwrd-lineage",
      },
      {
        id: "license",
        title: "License on fork",
        body: "Published projects carry terms. Forks keep citation baked into the branch.",
        linkLabel: "Legal",
        linkHref: "/legal/terms",
        mockup: "orwrd-license",
      },
      {
        id: "merge",
        title: "Combine paths",
        body: "Fold both updates into one branch, or keep two lines open until you ship.",
        linkLabel: "Closer look",
        linkHref: "/#workspace",
        mockup: "orwrd-merge",
      },
    ],
    lifecycleHeading: "Spans the full design conversation",
    lifecycleSub: "From shared trunk to solo exploration and back.",
    lifecycle: [
      {
        id: "plan",
        title: "Inherit",
        body: "Pick a save. Branch. Carry structure, materials, and notes forward.",
        linkLabel: "Try it",
        linkHref: BEGIN_PATH,
        mockup: "orwrd-inherit",
      },
      {
        id: "design",
        title: "Suggest & explore",
        body: "Peel off the trunk. Test a direction with suggestions — without touching live work.",
        linkLabel: "Rejoin story",
        linkHref: "/#story-rejoin",
        mockup: "orwrd-rejoin",
      },
      {
        id: "debug",
        title: "Rejoin or fork",
        body: "Merge back when the idea lands — or publish a fork with attribution intact.",
        linkLabel: "Fork story",
        linkHref: "/#story-fork",
        mockup: "orwrd-fork",
      },
    ],
    equippedHeading: "Equipped for team collaboration",
    equippedSub: "Same vault. Clear edges. No lost intent.",
    equipped: [
      {
        id: "branch",
        title: "Branch from any save",
        body: "Two directions from one checkpoint. Explore without touching main.",
        linkLabel: "Begin",
        linkHref: BEGIN_PATH,
        mockup: "orwrd-inherit",
      },
      {
        id: "together",
        title: "Together on the trunk",
        body: "Teammates stay on the live line while you explore — then rejoin with a merge.",
        linkLabel: "Pricing",
        linkHref: "/pricing",
        mockup: "orwrd-rejoin",
      },
      {
        id: "cite",
        title: "Attribution baked in",
        body: "Forks cite the source project. Licenses travel with the published line.",
        linkLabel: "Terms",
        linkHref: "/legal/terms",
        mockup: "orwrd-license",
      },
    ],
    extendHeading: "Extend the line",
    extendSub: "ORWRD sits on Echo moments and TINUM interconnect.",
    extend: [
      {
        id: "echo",
        title: "ECHO",
        body: "Branch from captured moments the second they land on the timeline.",
        linkLabel: "Explore Echo",
        linkHref: "/product/echo",
        mockup: "echo-timeline",
      },
      {
        id: "tinum",
        title: "TINUM",
        body: "Move the same lineage across tools and surfaces — then inherit from the right mark.",
        linkLabel: "Explore TINUM",
        linkHref: "/product/tinum",
        mockup: "tinum-scrub",
      },
      {
        id: "enterprise",
        title: "ENTERPRISE",
        body: "Govern branching across offices with SSO, audit, and dedicated support.",
        linkLabel: "Enterprise",
        linkHref: "/enterprise",
        mockup: "enterprise-org",
      },
    ],
    worksWithHeading: "Works with the tools you already use",
    worksWithSub: "Branching and suggestions sit on the same vault — including CAD and drawing apps.",
    worksWith: [
      {
        id: "cad",
        title: "CAD & 3D",
        body: "Inherit and rejoin from Rhino (and related model formats) moments captured by Echo — same vault, same lineage.",
        linkLabel: "Echo + Rhino",
        linkHref: "/echo",
      },
      {
        id: "drawings",
        title: "Drawings & layout",
        body: "Carry intent into Illustrator, InDesign, and presentation lanes without starting a parallel universe of dated folders.",
        linkLabel: "Lanes",
        linkHref: "/docs",
      },
      {
        id: "desk-orwrd",
        title: ESI_DESK,
        body: "Commit branch work from disk; Studio shows inherit / rejoin / fork edges on the Chronicle.",
        linkLabel: "Download desk",
        linkHref: "/download/desktop",
      },
    ],
    highlights: [
      {
        title: "Present → future, with suggestions",
        body: "ORWRD completes the next build from where you are — inherit, explore, rejoin, or fork.",
        category: "Product",
        date: "Jun 2026",
      },
      {
        title: "License-aware forks",
        body: "Published projects carry terms; attribution stays on the branch edge.",
        category: "Collaboration",
        date: "May 2026",
      },
      {
        title: "Merge without losing either path",
        body: "Keep two lines open until you’re ready — then combine or ship both.",
        category: "Chronicle",
        date: "Apr 2026",
      },
    ],
    trustedLine: "Lineage for teams that branch for real.",
  },

  tinum: {
    slug: "tinum",
    name: "TINUM",
    eyebrow: "Tinum · Multi-universe",
    headline: "Multi-universe movement across your work.",
    subhead:
      "Move between surfaces and tools without the save-and-open handoff. One interconnected Chronicle — scrub, compare, restore.",
    primaryCta: { label: "Open Studio", href: "/studio" },
    secondaryCta: { label: "Begin", href: BEGIN_PATH },
    heroMockup: "tinum-hero",
    surfacesHeading: "Everywhere you scrub",
    surfacesSub: "One agent across Studio, desk, and the dial.",
    surfaces: [
      {
        id: "web",
        title: "Studio",
        body: "Scrub the spindle in the browser. Checkpoints orbit the dial — each mark a version.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
        mockup: "tinum-web",
      },
      {
        id: "desk",
        title: ESI_DESK,
        body: "Pair a folder once. Commit from desk. Chronicle updates instantly — no export-import ritual.",
        linkLabel: "Get Esi desk",
        linkHref: "/download/desktop",
        mockup: "tinum-desk",
      },
      {
        id: "connect",
        title: "Connected capture",
        body: "Moments from your tools feed the same dial. History matches across surfaces with one vault.",
        linkLabel: "Explore Echo",
        linkHref: "/product/echo",
        mockup: "echo-connect",
      },
    ],
    understandHeading: "Interconnected without the handoff tax",
    understandSub: "TINUM indexes every commit so you never re-save and re-open just to move universes.",
    features: [
      {
        id: "scrub",
        title: "Scrub the dial",
        body: "Drag or scroll through checkpoints. The viewport shows the work at every moment.",
        linkLabel: "Try demo",
        linkHref: "/#workspace",
        mockup: "tinum-scrub",
      },
      {
        id: "compare",
        title: "Compare versions",
        body: "Two versions side by side. Changes highlighted so you know what moved.",
        linkLabel: "Closer look",
        linkHref: "/#workspace",
        mockup: "tinum-compare",
      },
      {
        id: "phases",
        title: "Sketch → Launch",
        body: "Phases on the machine: SKETCH, BUILD, REFINE, LAUNCH — always in order, across lanes.",
        linkLabel: "Studio",
        linkHref: "/studio",
        mockup: "tinum-phases",
      },
    ],
    lifecycleHeading: "Spans the full development lifecycle",
    lifecycleSub: "Plan, design, and restore — one continuous timeline across universes.",
    lifecycle: [
      {
        id: "plan",
        title: "Capture",
        body: "Every save lands on one timeline, always in order — across tools and lanes.",
        linkLabel: "Begin",
        linkHref: BEGIN_PATH,
        mockup: "tinum-phases",
      },
      {
        id: "design",
        title: "Move universes",
        body: "Jump surfaces without the manual handoff loop. Branch and merge stay intact.",
        linkLabel: "ORWRD",
        linkHref: "/product/orwrd",
        mockup: "tinum-compare",
      },
      {
        id: "debug",
        title: "Restore",
        body: "Land any checkpoint — files, previews, and metadata come back together.",
        linkLabel: "Open Studio",
        linkHref: "/studio",
        mockup: "tinum-restore",
      },
    ],
    equippedHeading: "Equipped for real creative engineering",
    equippedSub: "Files, commits, scrub, restore — sandboxed to your vault.",
    equipped: [
      {
        id: "formats",
        title: "Formats you already use",
        body: "Pair the folder, keep working in your tools. No second home to maintain by hand.",
        linkLabel: "Formats",
        linkHref: "/#desktop",
        mockup: "tinum-desk",
      },
      {
        id: "checkpoints",
        title: "Git-style checkpoints",
        body: "See how the project evolved. Roll back to a previous snapshot anytime.",
        linkLabel: "Studio",
        linkHref: "/studio",
        mockup: "tinum-restore",
      },
      {
        id: "context",
        title: "Point at what matters",
        body: "Jump to a phase, a lane, or a labeled moment — then scrub from there.",
        linkLabel: "Demo",
        linkHref: "/#workspace",
        mockup: "tinum-scrub",
      },
    ],
    extendHeading: "Extend the line",
    extendSub: "TINUM is the interconnect. Echo and ORWRD feed it.",
    extend: [
      {
        id: "echo",
        title: "ECHO",
        body: "Captured moments fill the Chronicle while you create — past to present.",
        linkLabel: "Explore Echo",
        linkHref: "/product/echo",
        mockup: "echo-hero",
      },
      {
        id: "orwrd",
        title: "ORWRD",
        body: "Inherit, suggest, rejoin, and fork from any mark on the dial — present to future.",
        linkLabel: "Explore ORWRD",
        linkHref: "/product/orwrd",
        mockup: "orwrd-hero",
      },
      {
        id: "enterprise",
        title: "ENTERPRISE",
        body: "One org Chronicle across offices — scrub and restore with governance.",
        linkLabel: "Enterprise",
        linkHref: "/enterprise",
        mockup: "enterprise-org",
      },
    ],
    worksWithHeading: "Works with the tools you already use",
    worksWithSub: "Multi-universe movement includes CAD and drawing apps — without the manual handoff.",
    worksWith: [
      {
        id: "rhino-ai-dwg",
        title: "Rhino ↔ Illustrator ↔ AutoCAD",
        body: "Move work across .3dm, .ai, and .dwg without manually saving and opening in the other app. Same vault, same dial.",
        linkLabel: "Echo setup",
        linkHref: "/echo",
      },
      {
        id: "more",
        title: "And more in the folder",
        body: "InDesign decks, SketchUp, and related deliverables can share the same project lanes — model, drawings, presentation.",
        linkLabel: "Docs",
        linkHref: "/docs",
      },
      {
        id: "desk-tinum",
        title: ESI_DESK,
        body: "Pair once on Windows. Desk commits from disk; Studio scrubs the interconnected Chronicle.",
        linkLabel: "Download desk",
        linkHref: "/download/desktop",
      },
    ],
    highlights: [
      {
        title: "Multi-universe movement",
        body: "One Chronicle across surfaces — no manual save-and-open handoffs.",
        category: "Product",
        date: "Jun 2026",
      },
      {
        title: "Restore without losing direction",
        body: "Land a checkpoint and keep moving forward from that state.",
        category: "Studio",
        date: "May 2026",
      },
      {
        title: "Web + desk + tools",
        body: "Same vault id — History matches across surfaces.",
        category: "Platform",
        date: "Apr 2026",
      },
    ],
    trustedLine: "Trusted by teams that refuse to lose a version — or a handoff.",
  },

  enterprise: {
    slug: "enterprise",
    name: "ENTERPRISE",
    eyebrow: "Enterprise · Org Chronicle",
    headline: "One design timeline for the whole organization.",
    subhead:
      "Every office, one Chronicle — restore any campus, any moment. Security review, SSO, and dedicated support when memory can’t live in siloed folders.",
    primaryCta: { label: "Contact sales", href: "mailto:support@esi.design" },
    secondaryCta: { label: "Join waitlist", href: ENTERPRISE_WAITLIST },
    heroMockup: "enterprise-hero",
    surfacesHeading: "Built for the organization",
    surfacesSub: "Governance and memory at org scale — without changing how people create.",
    surfaces: [
      {
        id: "org",
        title: "Org-wide Chronicle",
        body: "One timeline across studios and campuses. Memory isn’t trapped in a single project folder.",
        linkLabel: "Pricing",
        linkHref: "/pricing",
        mockup: "enterprise-org",
      },
      {
        id: "sso",
        title: "Identity & access",
        body: "SSO into every vault. Role-based access so the right people restore the right moments.",
        linkLabel: "Docs",
        linkHref: "/docs",
        mockup: "enterprise-sso",
      },
      {
        id: "support",
        title: "Dedicated support",
        body: "Security review, DPA, and a path to talk to humans when the org needs more than self-serve.",
        linkLabel: "Email us",
        linkHref: "mailto:support@esi.design",
        mockup: "enterprise-support",
      },
    ],
    understandHeading: "Stop losing studio memory",
    understandSub: "Enterprise keeps Echo, ORWRD, and TINUM under one governed roof.",
    features: [
      {
        id: "boundary",
        title: "Your boundary",
        body: "Chronicle can run inside your deployment boundary. Org-wide memory — not siloed project folders.",
        linkLabel: "Waitlist",
        linkHref: ENTERPRISE_WAITLIST,
        mockup: "enterprise-security",
      },
      {
        id: "audit",
        title: "Audit without copy-paste",
        body: "Log restores and merges for compliance — without turning designers into archivists.",
        linkLabel: "Usage limits",
        linkHref: "/legal/usage-limits",
        mockup: "enterprise-security",
      },
      {
        id: "scale",
        title: "Scale the product line",
        body: "Same Echo / ORWRD / TINUM story — with admin controls, higher limits, and priority paths.",
        linkLabel: "Models",
        linkHref: "/docs",
        mockup: "enterprise-org",
      },
    ],
    lifecycleHeading: "From pilot to org rollout",
    lifecycleSub: "Start with a studio. Expand when the Chronicle proves itself.",
    lifecycle: [
      {
        id: "pilot",
        title: "Pilot",
        body: "Run Echo + TINUM with a design team. Prove restore and review before you go org-wide.",
        linkLabel: "Begin",
        linkHref: BEGIN_PATH,
        mockup: "echo-studio",
      },
      {
        id: "govern",
        title: "Govern",
        body: "Add SSO, roles, and audit. Keep branching readable as more offices join the trunk.",
        linkLabel: "ORWRD",
        linkHref: "/product/orwrd",
        mockup: "enterprise-sso",
      },
      {
        id: "scale",
        title: "Scale",
        body: "Custom deployment options, dedicated support, and a security review when you’re ready.",
        linkLabel: "Contact",
        linkHref: "mailto:support@esi.design",
        mockup: "enterprise-support",
      },
    ],
    equippedHeading: "Equipped for enterprise reality",
    equippedSub: "Everything in Teams, plus the controls orgs actually need.",
    equipped: [
      {
        id: "deploy",
        title: "Custom deployment",
        body: "Options for how Chronicle sits in your environment — talk to us for the fit.",
        linkLabel: "Contact sales",
        linkHref: "mailto:support@esi.design",
        mockup: "enterprise-security",
      },
      {
        id: "security",
        title: "Security & DPA",
        body: "Security review and data processing agreements for procurement and legal.",
        linkLabel: "Legal",
        linkHref: "/legal",
        mockup: "enterprise-security",
      },
      {
        id: "human",
        title: "Dedicated support",
        body: "A real path for account, billing, and identity questions — not only a help page.",
        linkLabel: "support@esi.design",
        linkHref: "mailto:support@esi.design",
        mockup: "enterprise-support",
      },
    ],
    extendHeading: "The full product line",
    extendSub: "Enterprise wraps Echo, ORWRD, and TINUM for the organization.",
    extend: [
      {
        id: "echo",
        title: "ECHO",
        body: "Past → present capture across every studio that joins the org Chronicle.",
        linkLabel: "Explore Echo",
        linkHref: "/product/echo",
        mockup: "echo-hero",
      },
      {
        id: "orwrd",
        title: "ORWRD",
        body: "Governed branching — inherit, rejoin, and fork with attribution at scale.",
        linkLabel: "Explore ORWRD",
        linkHref: "/product/orwrd",
        mockup: "orwrd-hero",
      },
      {
        id: "tinum",
        title: "TINUM",
        body: "Scrub and restore across offices on one interconnected dial.",
        linkLabel: "Explore TINUM",
        linkHref: "/product/tinum",
        mockup: "tinum-hero",
      },
    ],
    worksWithHeading: "Works with the tools your studios already use",
    worksWithSub: "Same connectors as the product line — rolled out with org governance.",
    worksWith: [
      {
        id: "cad",
        title: "CAD & design apps",
        body: "Rhino, AutoCAD, Illustrator, InDesign, and folder-paired formats — under one org vault policy.",
        linkLabel: "Echo setup",
        linkHref: "/echo",
      },
      {
        id: "identity",
        title: "SSO / SAML",
        body: "Enterprise identity for vault access. Full SCIM admin consoles engage via support when needed.",
        linkLabel: "Contact",
        linkHref: "mailto:support@esi.design",
      },
      {
        id: "desk-ent",
        title: ESI_DESK,
        body: "Desk on Windows for studio machines; org Chronicle stays the source of truth on the web.",
        linkLabel: "Download desk",
        linkHref: "/download/desktop",
      },
    ],
    highlights: [
      {
        title: "Org Chronicle",
        body: "Every office, one design timeline — restore any campus, any moment.",
        category: "Enterprise",
        date: "Jun 2026",
      },
      {
        title: "Security review & DPA",
        body: "Procurement-ready path for studios that need more than self-serve.",
        category: "Trust",
        date: "May 2026",
      },
      {
        title: "Waitlist open",
        body: "Hold a spot — we’ll reach out when Enterprise opens.",
        category: "Pricing",
        date: "Apr 2026",
      },
    ],
    trustedLine: "For organizations that refuse to lose studio memory.",
  },
};

export function getProductPage(slug: string): ProductPageData | null {
  if (slug === "echo" || slug === "orwrd" || slug === "tinum" || slug === "enterprise") {
    return productPages[slug];
  }
  return null;
}
