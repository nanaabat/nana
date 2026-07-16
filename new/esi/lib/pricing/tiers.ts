/**
 * Esi pricing tiers Cursor-style layout.
 * Only `beta-test` (public Beta Test / GOS) has live Stripe checkout; others are waitlist or sales.
 */
import { BETA_PRICE_FOOTNOTE, BETA_PRICE_USD } from "@/types/billing";

export type PricingTierId =
  | "free"
  | "beta-test"
  | "pro"
  | "pro-plus"
  | "plus"
  | "teams-core"
  | "teams-standard"
  | "teams-premium"
  | "enterprise";

export type PricingColumnId = "free" | "individual" | "teams" | "enterprise";

export type BillingCycle = "monthly" | "yearly";

/** Annual = 10 months (2 months free). */
export const YEARLY_BILLING_MONTHS = 10;

export type PricingTierOption = {
  id: PricingTierId;
  label: string;
  /** Fixed label when not USD-tiered (Free, Custom). */
  priceLabel?: string;
  /** Monthly USD; yearly derived when omitted. */
  monthlyUsd?: number;
  /** Per-user suffix for Teams tiers. */
  perUser?: boolean;
  status: "available" | "coming_soon";
  /** Live Stripe checkout only Beta Test (public GOS path). */
  checkout?: boolean;
  includesLabel?: string;
  features: readonly string[];
};

export type PricingColumn = {
  id: PricingColumnId;
  title: string;
  defaultOptionId: PricingTierId;
  options?: readonly { id: PricingTierId; label: string }[];
  cta: {
    available: string;
    comingSoon: string;
    free: string;
  };
};

export const pricingPage = {
  title: "Pricing",
  yearlySavings: "Save 2 months with annual billing",
} as const;

function formatUsd(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return rounded % 1 === 0 ? String(rounded) : rounded.toFixed(2);
}

export function yearlyTotalFromMonthly(monthlyUsd: number): number {
  return Math.round(monthlyUsd * YEARLY_BILLING_MONTHS * 100) / 100;
}

export function yearlyEffectiveMonthly(monthlyUsd: number): number {
  return Math.round((yearlyTotalFromMonthly(monthlyUsd) / 12) * 100) / 100;
}

export function tierPriceDisplay(tier: PricingTierOption, cycle: BillingCycle): string {
  if (tier.priceLabel) return tier.priceLabel;
  if (tier.monthlyUsd == null) return "-";

  const suffix = tier.perUser ? "/user" : "";

  if (cycle === "monthly") {
    return `$${formatUsd(tier.monthlyUsd)}${suffix}/mo.`;
  }

  const effective = yearlyEffectiveMonthly(tier.monthlyUsd);
  return `$${formatUsd(effective)}${suffix}/mo.`;
}

export function tierPriceSubline(tier: PricingTierOption, cycle: BillingCycle): string | null {
  if (!tier.monthlyUsd || cycle === "monthly") return null;
  const suffix = tier.perUser ? "/user" : "";
  return `Billed annually ($${formatUsd(yearlyTotalFromMonthly(tier.monthlyUsd))}${suffix}/yr)`;
}

export const pricingColumns: readonly PricingColumn[] = [
  {
    id: "free",
    title: "Free Plan",
    defaultOptionId: "free",
    cta: {
      available: "Get started",
      comingSoon: "Join the waitlist",
      free: "Get started",
    },
  },
  {
    id: "individual",
    title: "Individual",
    defaultOptionId: "beta-test",
    options: [
      { id: "beta-test", label: "Beta Test" },
      { id: "pro", label: "Pro" },
      { id: "pro-plus", label: "Pro+" },
      { id: "plus", label: "Plus" },
    ],
    cta: {
      available: "Join beta test",
      comingSoon: "Join the waitlist",
      free: "Get started",
    },
  },
  {
    id: "teams",
    title: "Teams",
    defaultOptionId: "teams-core",
    options: [
      { id: "teams-core", label: "Core" },
      { id: "teams-standard", label: "Standard" },
      { id: "teams-premium", label: "Premium" },
    ],
    cta: {
      available: "Join the waitlist",
      comingSoon: "Join the waitlist",
      free: "Get started",
    },
  },
  {
    id: "enterprise",
    title: "Enterprise",
    defaultOptionId: "enterprise",
    cta: {
      available: "Contact sales for GOS",
      comingSoon: "Contact sales for GOS",
      free: "Get started",
    },
  },
];

export const pricingTiers: Record<PricingTierId, PricingTierOption> = {
  free: {
    id: "free",
    label: "Free Plan",
    priceLabel: "Free",
    status: "available",
    features: [
      "Create an account",
      "Browse public work on /explore",
      "Public profile",
      "Desktop app download",
      "Looking is free; acting is paid",
      "No credit card required",
    ],
  },
  "beta-test": {
    id: "beta-test",
    label: "Beta Test",
    monthlyUsd: BETA_PRICE_USD,
    status: "available",
    checkout: true,
    includesLabel: "Everything in Free Plan, plus:",
    features: [
      "GOS included (Seal, store, restore CAD sheets)",
      "No invite code required",
      "Private vaults for your own work",
      "Web workspace & version timeline",
      "Desktop app: pair a project folder",
      "Pay monthly to join the public beta test",
    ],
  },
  pro: {
    id: "pro",
    label: "Pro",
    monthlyUsd: 30,
    status: "coming_soon",
    includesLabel: "Everything in Beta Test, plus:",
    features: [
      "More private vaults",
      "More collaboration seats",
      "Echo for Rhino: design history in Rhino 7/8",
      "Branch, compare & merge workflows",
      "Higher vault storage & retention",
      "Details finalize as beta expands",
    ],
  },
  "pro-plus": {
    id: "pro-plus",
    label: "Pro+",
    monthlyUsd: 33.33,
    status: "coming_soon",
    includesLabel: "Everything in Pro, plus:",
    features: [
      "Higher vault storage & retention",
      "More private vaults",
      "Priority sync & export queues",
      "Early access to new connectors",
      "Details finalize as beta expands",
    ],
  },
  plus: {
    id: "plus",
    label: "Plus",
    monthlyUsd: 44.44,
    status: "coming_soon",
    includesLabel: "Everything in Pro, plus:",
    features: [
      "Expanded collaboration seats",
      "More private vaults & shared vault workflows",
      "Studio-ready handoff tools",
      "Details finalize as beta expands",
    ],
  },
  "teams-core": {
    id: "teams-core",
    label: "Core",
    monthlyUsd: 40,
    perUser: true,
    status: "coming_soon",
    includesLabel: "Everything in Individual, plus:",
    features: [
      "GOS for the studio",
      "More collaboration seats",
      "More private team vaults",
      "Centralized team billing",
      "Details coming soon. Join the waitlist",
    ],
  },
  "teams-standard": {
    id: "teams-standard",
    label: "Standard",
    monthlyUsd: 40,
    perUser: true,
    status: "coming_soon",
    includesLabel: "Everything in Teams Core, plus:",
    features: [
      "Shared team vaults at higher limits",
      "More collaboration & role-based access",
      "Channel-style studio coordination",
      "Details coming soon. Join the waitlist",
    ],
  },
  "teams-premium": {
    id: "teams-premium",
    label: "Premium",
    monthlyUsd: 80,
    perUser: true,
    status: "coming_soon",
    includesLabel: "Everything in Teams Standard, plus:",
    features: [
      "SSO / SAML (planned)",
      "Admin controls & audit trail (planned)",
      "Priority support lane",
      "More private vaults & collaboration capacity",
      "Details coming soon. Join the waitlist",
    ],
  },
  enterprise: {
    id: "enterprise",
    label: "Enterprise",
    priceLabel: "Custom",
    status: "coming_soon",
    includesLabel: "Everything in Teams, plus:",
    features: [
      "GOS for custom deployment",
      "Custom deployment options",
      "Dedicated support contact",
      "Security review & DPA discussion",
      "Volume licensing conversation",
    ],
  },
};

export function getTier(id: PricingTierId): PricingTierOption {
  return pricingTiers[id];
}

export function buildCheckoutPath(params?: {
  cycle?: BillingCycle;
  invite?: string;
  canceled?: boolean;
}): string {
  const q = new URLSearchParams();
  if (params?.cycle === "yearly") q.set("cycle", "yearly");
  const invite = params?.invite?.trim();
  if (invite) q.set("invite", invite.toUpperCase());
  if (params?.canceled) q.set("canceled", "1");
  const suffix = q.toString();
  return suffix ? `/checkout?${suffix}` : "/checkout";
}

export function checkoutPathForTier(tierId: PricingTierId, cycle: BillingCycle = "monthly"): string | null {
  if (tierId === "beta-test") return buildCheckoutPath({ cycle });
  return null;
}

/** Original FAQ copy kept as-is for the pricing page. */
export const pricingFaq = [
  {
    id: "what-is-esi",
    question: "What is Esi and how does it work?",
    answer:
      "Esi is a design time machine. Pair a project folder on web or desktop and every save becomes a version on your timeline. Scrub backward, branch, compare, merge, or restore without losing direction.",
  },
  {
    id: "what-for",
    question: "What should I use Esi for?",
    answer:
      "Any creative work that evolves over time: architecture, industrial design, automotive surfacing, robotics, animation, and more. If you iterate in Rhino, Illustrator, AutoCAD, SketchUp, or similar tools, Esi helps keep moments on a timeline.",
  },
  {
    id: "cost",
    question: "How much does it cost to use?",
    answer: `Free Plan is $0 for an account and /explore. Individual Beta Test is $${BETA_PRICE_USD}/month + tax and includes GOS (no invite code). See pricing for upcoming Pro, Teams, and Enterprise tiers.`,
  },
  {
    id: "desktop-free",
    question: "Can I use the desktop app on Free?",
    answer:
      "Yes. Download Esi desk and sign in with the same account. Looking on /explore stays free. GOS Seal, private vaults, storage, and collaboration require a paid plan; see usage limits for what Free Plan includes.",
  },
  {
    id: "formats",
    question: "What file formats are supported?",
    answer:
      ".3dm, .dwg, .dxf, .ai, .psd, .indd, .pdf, .png, .svg, and more. Esi tracks the files in your paired project, not just one format.",
  },
  {
    id: "teams",
    question: "Do you offer team or enterprise plans?",
    answer:
      "Teams Core and higher studio tiers are on the waitlist. For Enterprise GOS and custom deployment, contact sales. Individual Beta Test is available now for public monthly checkout.",
  },
] as const;

/** Shown on checkout only not on pricing grid. */
export const pricingCheckoutFootnote = BETA_PRICE_FOOTNOTE;
