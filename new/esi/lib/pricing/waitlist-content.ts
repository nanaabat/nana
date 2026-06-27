import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";

/** Time-machine scene — each tier gets a different Chronicle animation. */
export type WaitlistVisual =
  | "deep-chronicle"
  | "shared-branch"
  | "studio-rail"
  | "governed-chronicle"
  | "org-chronicle";

export const waitlistBetaBlock = {
  kicker: "Try the time machine",
  line: "Client wants last week's version? Scrub back — don't rebuild from scratch.",
  hint: "We'll email a beta code. Pair a folder, travel backward through every save.",
  ctaLabel: "Get beta code",
  haveCodeLabel: "Got a code?",
  tryLabel: "Start scrubbing",
  checkoutHref: "/checkout",
  successMessage: "Check your inbox — your timeline is waiting.",
  panelNote: "Pro beta is live — every save remembered.",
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
  href: waitlistBetaBlock.checkoutHref,
} as const;

export type WaitlistTierContent = {
  tierId: PricingTierId;
  kicker: string;
  hook: string;
  /** One line under the animation — pain → promise. */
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
    tagline: "Big vault, long project — the rail shouldn't run out before you do.",
    visual: "deep-chronicle",
    perks: [
      "Scrub years of saves, not just last week",
      "Restore the assembly — skip the zip archaeology",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge — we'll ping you when Pro+ opens.",
  },
  plus: {
    tierId: "plus",
    kicker: "Plus · shared timeline",
    hook: "Stop the overwrite wars.",
    tagline: "Branch the risky idea. Merge the winner. Never lose the trunk.",
    visual: "shared-branch",
    perks: [
      "Two designers, one rail — no more v3_final_FINAL",
      "Compare moments side by side before you commit",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge — we'll ping you when Plus opens.",
  },
  "teams-standard": {
    tierId: "teams-standard",
    kicker: "Teams · studio rail",
    hook: "Stop the handoff panic.",
    tagline: "Tuesday's board export lives on the timeline — not in someone's Downloads.",
    visual: "studio-rail",
    perks: [
      "Every teammate's save lands on one Chronicle",
      "Restore their last moment — don't chase the file",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge — we'll ping you when Teams opens.",
  },
  "teams-premium": {
    tierId: "teams-premium",
    kicker: "Teams Premium · governed dial",
    hook: "IT needs proof. You need flow.",
    tagline: "Audit who scrubbed where — without slowing the time machine.",
    visual: "governed-chronicle",
    perks: [
      "SSO into every vault, one sign-in",
      "Log every restore — compliance without copy-paste hell",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge — we'll ping you when Premium opens.",
  },
  enterprise: {
    tierId: "enterprise",
    kicker: "Enterprise · org Chronicle",
    hook: "Stop losing studio memory.",
    tagline: "Every office, one design timeline — restore any campus, any moment.",
    visual: "org-chronicle",
    perks: [
      "Chronicle runs inside your boundary",
      "Org-wide memory — not siloed project folders",
    ],
    ctaLabel: "Hold my spot",
    legalNote: "No charge — we'll reach out when Enterprise opens.",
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
