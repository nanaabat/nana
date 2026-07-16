import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";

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

export const waitlistByTier: Record<
  Exclude<PricingTierId, "free" | "beta-test">,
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
    ctaLabel: "Hold my spot",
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
  "teams-core": {
    tierId: "teams-core",
    kicker: "Teams Core · studio GOS",
    hook: "Stop the handoff panic.",
    tagline: "More collaboration and private team vaults when the studio is ready.",
    visual: "studio-rail",
    perks: [
      "GOS for the studio, not just solo Seal",
      "More private team vaults and seats",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge. We email you if Teams Core opens.",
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
    kicker: "Enterprise · org GOS",
    hook: "Stop losing studio memory.",
    tagline: "Custom GOS deployment, dedicated support, and security review.",
    visual: "org-chronicle",
    perks: [
      "GOS deployment options inside your boundary (planned)",
      "Org-wide memory, not siloed project folders",
    ],
    ctaLabel: "Contact sales for GOS",
    legalNote: "Talk to sales about Enterprise GOS and custom deployment.",
  },
};

const WAITLIST_TIER_IDS = new Set<PricingTierId>(
  Object.values(pricingTiers)
    .filter((t) => t.status === "coming_soon" && t.id !== "enterprise")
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

export const CONTACT_SALES_GOS_PATH = "/contact-sales";

export const waitlistTierOptions = (
  ["pro", "pro-plus", "plus", "teams-core", "teams-standard", "teams-premium"] as const
).map((id) => ({
  id,
  label: pricingTiers[id].label,
  path: buildWaitlistPath(id),
}));
