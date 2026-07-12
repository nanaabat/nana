import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";

/** Time-machine scene each tier gets a different Chronicle animation. */
export type WaitlistVisual =
  | "deep-chronicle"
  | "shared-branch"
  | "studio-rail"
  | "governed-chronicle"
  | "org-chronicle";

export const waitlistBetaBlock = {
  kicker: "Pro beta",
  line: "Pro beta is invite-only. Request a code and we email you if a spot opens.",
  panelNote: "Pro beta is invite-only.",
  tryLabel: "Join beta program",
  applyHref: "/beta",
  checkoutHref: "/checkout",
  ctaLabel: "Request beta code",
  hint: "We email a code if a spot opens and you are approved.",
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

export const waitlistByTier: Record<
  Exclude<PricingTierId, "free" | "pro">,
  WaitlistTierContent
> = {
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
    ctaLabel: "Hold my spot",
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
    ctaLabel: "Hold my spot",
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
    ctaLabel: "Hold my spot",
    legalNote: "No charge. We email you if Teams opens.",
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
    ctaLabel: "Hold my spot",
    legalNote: "No charge. We email you if Premium opens.",
  },
  enterprise: {
    tierId: "enterprise",
    kicker: "Enterprise · org Chronicle",
    hook: "Stop losing studio memory.",
    tagline: "Every office, one design timeline. Campuses stay connected on the Chronicle.",
    visual: "org-chronicle",
    perks: [
      "Chronicle deployment options inside your boundary (planned)",
      "Org-wide memory, not siloed project folders",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge. We reach out if Enterprise opens.",
  },
};

const WAITLIST_TIER_IDS = new Set<PricingTierId>(
  Object.values(pricingTiers)
    .filter((t) => t.status === "coming_soon")
    .map((t) => t.id),
);

export function isWaitlistTier(tierId: string | undefined | null): tierId is PricingTierId {
  return Boolean(tierId && WAITLIST_TIER_IDS.has(tierId as PricingTierId));
}

export function waitlistContentForTier(tierId: PricingTierId): WaitlistTierContent | null {
  if (tierId in waitlistByTier) {
    return waitlistByTier[tierId as keyof typeof waitlistByTier];
  }
  return null;
}

export function buildWaitlistPath(tierId?: PricingTierId | null): string {
  if (tierId && WAITLIST_TIER_IDS.has(tierId)) {
    return `/waitlist?tier=${encodeURIComponent(tierId)}`;
  }
  return "/waitlist";
}

export const waitlistTierOptions = (
  ["pro-plus", "plus", "teams-standard", "teams-premium", "enterprise"] as const
).map((id) => ({
  id,
  label: pricingTiers[id].label,
  path: buildWaitlistPath(id),
}));
