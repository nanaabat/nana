/**
 * Time machine copy — studio opening, cockpit, landing (single source).
 */
import { ESI_TAGLINE } from "@/lib/copy/brand";

export const TIME_MACHINE_BRAND = {
  eyebrow: "Chronicle",
  title: ESI_TAGLINE.full,
  tagline: "Every save remembered. Scrub any version. Restore any moment.",
  achievements: [
    "Every commit remembered",
    "Scrub any version",
    "Restore without losing direction",
  ] as const,
  phases: ["SKETCH", "BUILD", "REFINE", "LAUNCH"] as const,
} as const;

export const TIME_MACHINE_STUDIO = {
  cockpit: {
    lede: "Scrub the spindle — the vault appears in the viewport exactly as it was saved.",
  },
  loading: {
    line: "Loading your Chronicle…",
    sub: "Vaults and commits coming onto the machine.",
  },
  ignition: {
    noVault: {
      subtitle: "Link a vault. Pair your folder. The dial fills with every save.",
      primaryCta: "Link first vault",
      secondaryCta: "See full demo",
      secondaryHref: "/demo",
      activePath: 0,
    },
    awaitingSave: {
      subtitle: (title: string) =>
        `“${title}” is ready — one commit and you can scrub backward through the whole project.`,
      primaryCta: "Add first commit",
      secondaryCta: "Preview the machine",
      secondaryHref: "/demo/studio",
      activePath: 2,
    },
    path: [
      { label: "Vault", hint: "Create a home for the project" },
      { label: "Pair", hint: "Connect desktop or upload" },
      { label: "Scrub", hint: "Jump to any save on the dial" },
    ] as const,
    tertiary: { label: "Get desktop", href: "/download/desktop" },
  },
} as const;

/** Landing hero spindle — mirrors studio opening language. */
export const TIME_MACHINE_LANDING = {
  title: TIME_MACHINE_BRAND.title,
  lede: "Every save on the Chronicle — scrub backward, commit forward, restore without losing direction.",
  nowLabel: "NOW",
  liveStamp: "live",
  orbitHint: "Twelve saves orbit the dial — each mark is a version of your work.",
  achievements: TIME_MACHINE_BRAND.achievements,
  phases: TIME_MACHINE_BRAND.phases,
} as const;
