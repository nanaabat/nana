/**
 * Time machine copy studio opening, cockpit, landing (single source).
 */
import { ESI_TAGLINE } from "@/lib/copy/brand";

export const TIME_MACHINE_BRAND = {
  eyebrow: "Chronicle",
  title: ESI_TAGLINE.full,
  tagline: "Meaningful saves on one timeline. Scrub versions. Return to a moment.",
  achievements: [
    "Commits on one timeline",
    "Scrub versions",
    "Restore without losing direction",
  ] as const,
  phases: ["SKETCH", "BUILD", "REFINE", "LAUNCH"] as const,
} as const;

export const TIME_MACHINE_STUDIO = {
  cockpit: {
    lede: "Each vault is a folder. Trace files inside connect to OOO and scrub the same History on web and Rhino.",
  },
  loading: {
    line: "Loading your Chronicle…",
    sub: "Vaults and commits coming onto the machine.",
  },
  ignition: {
    noVault: {
      subtitle: "Link a vault, then OooConnect in Rhino History fills the dial on web and CAD.",
      primaryCta: "Link first vault",
      secondaryCta: "See full demo",
      secondaryHref: "/demo",
      activePath: 0,
    },
    awaitingSave: {
      subtitle: (title: string) =>
        `“${title}” is ready one commit and you can scrub backward through the whole project.`,
      primaryCta: "Add first commit",
      secondaryCta: "Preview the machine",
      secondaryHref: "/demo/studio",
      activePath: 2,
    },
    awaitingHistory: {
      subtitle: (title: string) =>
        `"${title}" is connected waiting for first History sync from Rhino or web Land.`,
      primaryCta: "Connect in Rhino",
      secondaryCta: "Open vault",
      secondaryHref: (projectId: string) => `/projects/${projectId}`,
      activePath: 1,
    },
    path: [
      { label: "Vault", hint: "Create a home for the project" },
      { label: "Connect", hint: "OooConnect binds the folder no manual pairing" },
      { label: "Scrub", hint: "Jump to any History row on the dial" },
    ] as const,
    tertiary: { label: "Get desktop", href: "/download/desktop" },
  },
} as const;

/** Landing hero spindle mirrors studio opening language. */
export const TIME_MACHINE_LANDING = {
  title: TIME_MACHINE_BRAND.title,
  lede: "Every save on the Chronicle. Scrub backward, commit forward, restore without losing direction.",
  nowLabel: "NOW",
  liveStamp: "live",
  orbitHint: "Twelve saves orbit the dial. Each mark is a version of your work.",
  achievements: TIME_MACHINE_BRAND.achievements,
  phases: TIME_MACHINE_BRAND.phases,
} as const;
