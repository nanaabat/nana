import { CONTACT_SALES_PATH, type PricingTierId } from "@/lib/pricing/tiers";

/** Time-machine scene each tier gets a different Chronicle animation. */
export type WaitlistVisual =
  | "deep-chronicle"
  | "shared-branch"
  | "studio-rail"
  | "governed-chronicle"
  | "org-chronicle";

export const waitlistBetaBlock = {
  kicker: "Pro Beta",
  line: "Pro Beta includes GOS plus all models. Invite code required at checkout.",
  panelNote: "Pro Beta is invite-gated monthly checkout with GOS + models.",
  tryLabel: "Join Pro Beta",
  applyHref: "/checkout?product=pro-beta",
  checkoutHref: "/checkout?product=pro-beta",
  ctaLabel: "Join Pro Beta",
  hint: "Flat monthly price. Enter your beta invite code to continue.",
  haveCodeLabel: "Already have a code?",
  successMessage: "Request received. We will email you if a Pro Beta spot opens and next steps are ready.",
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
  "teams-core",
  "teams-beta-core",
  "teams-standard",
  "teams-premium",
  "enterprise-custom",
]);

/** Legacy waitlist keys still accepted in URLs / forms. */
const WAITLIST_ALIASES: Record<string, PricingTierId> = {
  enterprise: "enterprise-custom",
};

export const waitlistByTier: Record<
  | "teams-core"
  | "teams-beta-core"
  | "teams-standard"
  | "teams-premium"
  | "enterprise-custom",
  WaitlistTierContent
> = {
  "teams-core": {
    tierId: "teams-core",
    kicker: "Teams Core · Echo + Mist",
    hook: "Studio seats when you have a code.",
    tagline: "Echo + Mist on shared timelines. Invite unlocks checkout at $39.99/user/mo.",
    visual: "studio-rail",
    perks: [
      "Echo + Mist for the studio",
      "Invite code at checkout, or waitlist here",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Teams Core invite is available.",
  },
  "teams-beta-core": {
    tierId: "teams-beta-core",
    kicker: "Teams Beta Core · full models",
    hook: "Full model set for studio teams.",
    tagline: "Echo, ORWD, Mist, Inum, Trace. Invite unlocks checkout at $49.99/user/mo.",
    visual: "shared-branch",
    perks: [
      "Full model set on shared Chronicles",
      "Invite code at checkout, or waitlist here",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Teams Beta Core invite is available.",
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
    kicker: "Teams Premium · governed dial",
    hook: "IT needs proof. You need flow.",
    tagline: "Full models plus admin lane. Invite unlocks checkout at $89.99/user/mo.",
    visual: "governed-chronicle",
    perks: [
      "SSO into every vault, one sign-in (planned)",
      "Invite code at checkout, or waitlist here",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge to join. We email you when a Teams Premium invite is available.",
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
  // Individual Pro ladder is live checkout (not waitlist).
  if (
    tierId === "pro" ||
    tierId === "pro-beta" ||
    tierId === "pro-plus" ||
    tierId === "plus" ||
    tierId === "gos" ||
    tierId === "beta-test"
  ) {
    const product =
      tierId === "gos" || tierId === "pro"
        ? "pro"
        : tierId === "beta-test" || tierId === "pro-beta"
          ? "pro-beta"
          : tierId;
    return `/checkout?product=${encodeURIComponent(product)}`;
  }
  const normalized = normalizeWaitlistTierId(tierId ?? null);
  if (normalized) {
    return `/waitlist?tier=${encodeURIComponent(normalized)}`;
  }
  return "/waitlist";
}

export const CONTACT_SALES_GOS_PATH = CONTACT_SALES_PATH;

const WAITLIST_OPTION_LABELS: Record<
  "teams-core" | "teams-beta-core" | "teams-standard" | "teams-premium" | "enterprise-custom",
  string
> = {
  "teams-core": "Teams Core",
  "teams-beta-core": "Teams Beta Core",
  "teams-standard": "Teams Standard",
  "teams-premium": "Teams Premium",
  "enterprise-custom": "Enterprise Custom",
};

export const waitlistTierOptions = (
  Object.keys(WAITLIST_OPTION_LABELS) as Array<keyof typeof WAITLIST_OPTION_LABELS>
).map((id) => ({
  id,
  label: WAITLIST_OPTION_LABELS[id],
  path: buildWaitlistPath(id),
}));
