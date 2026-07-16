import { CONTACT_SALES_PATH, pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";

/** Time-machine scene each tier gets a different Chronicle animation. */
export type WaitlistVisual =
  | "deep-chronicle"
  | "shared-branch"
  | "studio-rail"
  | "governed-chronicle"
  | "org-chronicle";

export const waitlistBetaBlock = {
  kicker: "Beta Test",
  line: "Public Beta Test includes GOS. Pay monthly at checkout. No invite code required.",
  panelNote: "Beta Test is public monthly checkout with GOS.",
  tryLabel: "Join beta test",
  applyHref: "/checkout",
  checkoutHref: "/checkout",
  ctaLabel: "Join beta test",
  hint: "Checkout confirms the monthly amount with tax. No invite code for GOS.",
  haveCodeLabel: "Already have a code?",
  successMessage: "Request received. We will email you if a beta spot opens and next steps are ready.",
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
  "pro-plus",
  "plus",
  "teams-standard",
  "teams-premium",
  "enterprise-custom",
]);

/** Legacy waitlist keys still accepted in URLs / forms. */
const WAITLIST_ALIASES: Record<string, PricingTierId> = {
  enterprise: "enterprise-custom",
  "teams-core": "teams-standard",
};

export const waitlistByTier: Record<
  "pro" | "pro-plus" | "plus" | "teams-standard" | "teams-premium" | "enterprise-custom",
  WaitlistTierContent
> = {
  pro: {
    tierId: "pro",
    kicker: "Pro · more vaults & collab",
    hook: "Outgrow solo Beta Test.",
    tagline: "More private vaults and collaboration when your timeline needs a crew.",
    visual: "shared-branch",
    perks: [
      "More private vaults than Beta Test",
      "Collaboration seats for small studio work",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge. We email you if Pro opens.",
  },
  "pro-plus": {
    tierId: "pro-plus",
    kicker: "Pro+ · deeper Chronicle",
    hook: "Stop losing history.",
    tagline: "Big vault, long project. The rail shouldn't run out before you do.",
    visual: "deep-chronicle",
    perks: [
      "Scrub years of saves, not just last week",
      "Restore the assembly. Skip the zip archaeology",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge. We email you if Pro+ opens.",
  },
  plus: {
    tierId: "plus",
    kicker: "Plus · shared timeline",
    hook: "Stop the overwrite wars.",
    tagline: "Branch the risky idea. Merge the winner. Keep the trunk readable.",
    visual: "shared-branch",
    perks: [
      "Two designers, one rail. No more v3_final_FINAL",
      "Compare moments side by side before you commit",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge. We email you if Plus opens.",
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
    tagline: "Audit who scrubbed where, without slowing the time machine.",
    visual: "governed-chronicle",
    perks: [
      "SSO into every vault, one sign-in (planned)",
      "Restore logs for admin review, without copy-paste hell (planned)",
    ],
    ctaLabel: "Join waitlist",
    legalNote: "No charge. We email you if Premium opens.",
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
  const normalized = normalizeWaitlistTierId(tierId ?? null);
  if (normalized) {
    return `/waitlist?tier=${encodeURIComponent(normalized)}`;
  }
  return "/waitlist";
}

export const CONTACT_SALES_GOS_PATH = CONTACT_SALES_PATH;

export const waitlistTierOptions = (
  ["pro", "pro-plus", "plus", "teams-standard", "teams-premium", "enterprise-custom"] as const
).map((id) => ({
  id,
  label:
    id === "teams-standard"
      ? "Teams Standard"
      : id === "teams-premium"
        ? "Teams Premium"
        : id === "enterprise-custom"
          ? "Enterprise Custom"
          : pricingTiers[id].label,
  path: buildWaitlistPath(id),
}));
