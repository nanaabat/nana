/**
 * Time machine copy studio opening, cockpit, landing (single source).
 */
import { ESI_TAGLINE } from "@/lib/copy/brand";
import { DOUDS_LABEL, DOUD_TRAVEL_LABEL } from "@/lib/doud/doud-surface-nav";
import { VAULT_SHEET_COPY } from "@/lib/ooo/vault-sheet";

export const TIME_MACHINE_BRAND = {
  eyebrow: DOUD_TRAVEL_LABEL,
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
    lede: VAULT_SHEET_COPY.studioCockpitLede,
  },
  loading: {
    line: `Loading ${DOUD_TRAVEL_LABEL}…`,
    sub: "Vaults and sheet history coming onto the machine.",
  },
  ignition: {
    noVault: {
      subtitle: "Create a vault, then Connect in Dood (dc) to bind a sheet. History fills the dial on web and CAD.",
      primaryCta: "Link first vault",
      secondaryCta: "See full demo",
      secondaryHref: "/demo",
      activePath: 0,
    },
    awaitingSave: {
      subtitle: (title: string) =>
        `“${title}” is ready. Seal or save on a sheet and you can scrub backward through the vault.`,
      primaryCta: "Add first commit",
      secondaryCta: "Preview the machine",
      secondaryHref: "/demo/studio",
      activePath: 2,
    },
    awaitingHistory: {
      subtitle: (title: string) =>
        `"${title}" is connected. Waiting for first History sync from a sheet in Rhino.`,
      primaryCta: "Connect in Rhino",
      secondaryCta: "Open vault",
      secondaryHref: (projectId: string) => `/projects/${projectId}`,
      activePath: 1,
    },
    path: [
      { label: DOUDS_LABEL, hint: "Create the project memory container" },
      { label: "Sheet", hint: VAULT_SHEET_COPY.connectPathHint },
      { label: "Scrub", hint: "Jump to any History row on the dial" },
    ] as const,
    tertiary: { label: "Get desktop", href: "/download/desktop" },
  },
} as const;

/** Landing hero spindle mirrors studio opening language. */
export const TIME_MACHINE_LANDING = {
  title: TIME_MACHINE_BRAND.title,
  lede: `Every save on ${DOUD_TRAVEL_LABEL}. Scrub backward, commit forward, restore without losing direction.`,
  nowLabel: "NOW",
  liveStamp: "live",
  orbitHint: "Twelve saves orbit the dial. Each mark is a version of your work.",
  achievements: TIME_MACHINE_BRAND.achievements,
  phases: TIME_MACHINE_BRAND.phases,
} as const;
