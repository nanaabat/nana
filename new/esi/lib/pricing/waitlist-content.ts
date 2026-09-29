import { CONTACT_SALES_PATH, type PricingTierId } from "@/lib/pricing/tiers";

/** Time-machine scene each tier gets a different Chronicle animation. */
export type WaitlistVisual =
  | "deep-chronicle"
  | "shared-branch"
  | "studio-rail"
  | "governed-chronicle"
  | "org-chronicle";

export const waitlistBetaBlock = {
  kicker: "Beta Individual",
  line: "Beta Individual is invite only. Have a code? Get started at checkout.",
  panelNote: "Invite only. Have a code? Get started at checkout.",
  tryLabel: "Get started",
  applyHref: "/checkout?product=pro-beta",
  checkoutHref: "/checkout?product=pro-beta",
  ctaLabel: "Get started",
  hint: "Enter your invite code to continue.",
  haveCodeLabel: "Already have a code?",
  successMessage: "Request received. We will email you if a Beta Individual spot opens.",
} as const;

export const waitlistPageCopy = {
  waitlistSectionLabel: "Notify me when this ships",
  pickerKicker: "Future tiers",
  pickerHook: "Pick what you're building toward.",
  productMeta: "Not on the rail yet",
} as const;

/** @deprecated use waitlistBetaBlock */
export const waitlistBetaCta = {
  line: waitlistBetaBlock.panelNote,
  linkLabel: waitlistBetaBlock.tryLabel,
  href: waitlistBetaBlock.applyHref,
} as const;

export type WaitlistTierContent = {
  tierId: PricingTierId;
  kicker: string;
  hook: string;
  /** One line under the animation pain → promise. */
  tagline: string;
  visual: WaitlistVisual;
  perks: readonly [string, string];
  ctaLabel: string;
  legalNote: string;
};

const WAITLIST_TIER_IDS = new Set<PricingTierId>([
  "pro",
  "pro-beta",
  "pro-plus",
  "plus",
  "teams-core",
  "teams-beta-core",
  "teams-standard",
  "teams-premium",
  "enterprise-custom",
]);

/** Legacy waitlist keys still accepted in URLs / forms. */
const WAITLIST_ALIASES: Record<string, PricingTierId> = {
  enterprise: "enterprise-custom",
  "beta-test": "pro-beta",
  "beta-individual": "pro",
  "beta-team": "teams-core",
  ultra: "plus",
  "pro-plus": "pro-plus",
  "core-pro": "teams-beta-core",
  "core-plus": "teams-premium",
};

export const waitlistByTier: Record<
  | "pro"
  | "pro-beta"
  | "pro-plus"
  | "plus"
  | "teams-core"
  | "teams-beta-core"
  | "teams-standard"
  | "teams-premium"
  | "enterprise-custom",
  WaitlistTierContent
> = {
  pro: {
    tierId: "pro",
    kicker: "Pro",
    hook: "2x.",
    tagline: "Beta Individual Pro is 2x. Join the waitlist if you do not have a code.",
    visual: "deep-chronicle",
    perks: ["2x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Pro invite is available.",
  },
  "pro-beta": {
    tierId: "pro-beta",
    kicker: "Pro",
    hook: "2x.",
    tagline: "Beta Individual Pro is 2x. Join the waitlist if you do not have a code.",
    visual: "deep-chronicle",
    perks: ["2x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Pro invite is available.",
  },
  "pro-plus": {
    tierId: "pro-plus",
    kicker: "Pro Plus",
    hook: "5x.",
    tagline: "Beta Individual Pro Plus is 5x. Invite only.",
    visual: "deep-chronicle",
    perks: ["5x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Pro Plus invite is available.",
  },
  plus: {
    tierId: "plus",
    kicker: "Ultra",
    hook: "20x.",
    tagline: "Beta Individual Ultra is 20x. Invite only.",
    visual: "deep-chronicle",
    perks: ["20x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when an Ultra invite is available.",
  },
  "teams-core": {
    tierId: "teams-core",
    kicker: "Core",
    hook: "2x.",
    tagline: "Beta Team Core is 2x. Invite only.",
    visual: "studio-rail",
    perks: ["2x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Core invite is available.",
  },
  "teams-beta-core": {
    tierId: "teams-beta-core",
    kicker: "Core Pro",
    hook: "5x.",
    tagline: "Beta Team Core Pro is 5x. Invite only.",
    visual: "shared-branch",
    perks: ["5x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Core Pro invite is available.",
  },
  "teams-standard": {
    tierId: "teams-standard",
    kicker: "Teams · studio rail",
    hook: "Stop the handoff panic.",
    tagline: "Tuesday's board export lives on the timeline, not in someone's Downloads.",
    visual: "studio-rail",
    perks: [
      "Every teammate's save lands on one Chronicle",
      "Restore their last moment. Don't chase the file",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge. We email you if Teams Standard opens.",
  },
  "teams-premium": {
    tierId: "teams-premium",
    kicker: "Core Plus",
    hook: "20x.",
    tagline: "Beta Team Core Plus is 20x. Invite only.",
    visual: "governed-chronicle",
    perks: ["20x", "Have a code? Get started at checkout"],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Core Plus invite is available.",
  },
  "enterprise-custom": {
    tierId: "enterprise-custom",
    kicker: "Enterprise Custom · beyond Core GOS",
    hook: "Stop losing studio memory.",
    tagline: "Other enterprise products, custom packs, and deployment paths.",
    visual: "org-chronicle",
    perks: [
      "Products beyond Enterprise Core GOS (planned)",
      "Org-wide memory, not siloed project folders",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge. We email you if Custom opens. For Core GOS, contact sales.",
  },
};

export function normalizeWaitlistTierId(tierId: string | undefined | null): PricingTierId | null {
  if (!tierId) return null;
  const mapped = WAITLIST_ALIASES[tierId] ?? tierId;
  if (WAITLIST_TIER_IDS.has(mapped as PricingTierId)) {
    return mapped as PricingTierId;
  }
  return null;
}

export function isWaitlistTier(tierId: string | undefined | null): tierId is PricingTierId {
  return Boolean(normalizeWaitlistTierId(tierId));
}

export function waitlistContentForTier(tierId: PricingTierId): WaitlistTierContent | null {
  const normalized = normalizeWaitlistTierId(tierId);
  if (normalized && normalized in waitlistByTier) {
    return waitlistByTier[normalized as keyof typeof waitlistByTier];
  }
  return null;
}

export function buildWaitlistPath(tierId?: PricingTierId | null): string {
  if (tierId === "gos") {
    return "/checkout?product=pro";
  }
  const normalized = normalizeWaitlistTierId(tierId ?? null);
  if (normalized) {
    return `/waitlist?tier=${encodeURIComponent(normalized)}`;
  }
  return "/waitlist";
}

export const CONTACT_SALES_GOS_PATH = CONTACT_SALES_PATH;

const WAITLIST_OPTION_LABELS: Record<
  | "pro"
  | "pro-plus"
  | "plus"
  | "teams-core"
  | "teams-beta-core"
  | "teams-premium"
  | "enterprise-custom",
  string
> = {
  pro: "Pro",
  "pro-plus": "Pro Plus",
  plus: "Ultra",
  "teams-core": "Core",
  "teams-beta-core": "Core Pro",
  "teams-premium": "Core Plus",
  "enterprise-custom": "Enterprise Custom",
};

export const waitlistTierOptions = (
  Object.keys(WAITLIST_OPTION_LABELS) as Array<keyof typeof WAITLIST_OPTION_LABELS>
).map((id) => ({
  id,
  label: WAITLIST_OPTION_LABELS[id],
  path: buildWaitlistPath(id),
}));
