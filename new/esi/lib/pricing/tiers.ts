/**
 * Esi pricing tiers Cursor-style layout.
 * Live Individual: Pro (open), Pro Beta / Pro+ / Plus (invite-gated).
 * Teams Core + Enterprise Core remain available.
 */
import {
  PLUS_MONTHLY_USD,
  PRO_BETA_MONTHLY_USD,
  PRO_MONTHLY_USD,
  PRO_PLUS_MONTHLY_USD,
  individualPlans,
} from "@/lib/pricing/individual-plans";
import {
  TEAMS_BETA_CORE_MONTHLY_USD,
  TEAMS_CORE_MONTHLY_USD,
  TEAMS_PREMIUM_MONTHLY_USD,
} from "@/lib/pricing/teams-plans";
import type { CheckoutProduct } from "@/lib/pricing/checkout-product";
import {
  DOUD_MODEL_REWIND_COLLABORATE_LABEL,
  DOUD_MODEL_SET_PRICING_LABEL,
} from "@/lib/doud/model-display";
import { FLAT_PRICE_FOOTNOTE } from "@/types/billing";

export type { CheckoutProduct } from "@/lib/pricing/checkout-product";

export type PricingTierId =
  | "free"
  | "gos"
  | "beta-test"
  | "pro"
  | "pro-beta"
  | "pro-plus"
  | "plus"
  | "teams-core"
  | "teams-beta-core"
  | "teams-standard"
  | "teams-premium"
  | "teams-premium-pack5"
  | "enterprise-core"
  | "enterprise-custom";

export type PricingColumnId = "free" | "individual" | "teams" | "enterprise";

export type BillingCycle = "monthly" | "yearly";

/** Primary CTA kind for a tier. */
export type PricingCtaKind = "get_started" | "join_beta" | "waitlist" | "contact_sales";

/** Annual = 10 months (2 months free) when yearly is offered. */
export const YEARLY_BILLING_MONTHS = 10;

/** Legacy GOS entry; routes to Pro checkout. */
export const GOS_START_PATH = "/gos/start";

/** Enterprise GOS / sales conversation. */
export const CONTACT_SALES_PATH = "/contact-sales";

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
  /** Fee-aware / flat Stripe checkout product. */
  productCheckout?: CheckoutProduct;
  /** Legacy flag: Individual Beta Test style. */
  checkout?: boolean;
  /** Legacy GOS start path. */
  gosStart?: boolean;
  /** Invite code required before payment. */
  inviteRequired?: boolean;
  ctaKind: PricingCtaKind;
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
      comingSoon: "Join waitlist",
      free: "Get started",
    },
  },
  {
    id: "individual",
    title: "Individual",
    defaultOptionId: "pro",
    options: [
      { id: "pro", label: "Pro" },
      { id: "pro-plus", label: "Pro Plus" },
      { id: "plus", label: "Ultra" },
    ],
    cta: {
      available: "Get started",
      comingSoon: "Join waitlist",
      free: "Get started",
    },
  },
  {
    id: "teams",
    title: "Teams",
    defaultOptionId: "teams-core",
    options: [
      { id: "teams-core", label: "Core" },
      { id: "teams-beta-core", label: "Core Pro" },
      { id: "teams-premium", label: "Core Plus" },
    ],
    cta: {
      available: "Get started",
      comingSoon: "Join waitlist",
      free: "Get started",
    },
  },
  {
    id: "enterprise",
    title: "Enterprise",
    defaultOptionId: "enterprise-core",
    options: [
      { id: "enterprise-core", label: "Core" },
      { id: "enterprise-custom", label: "Custom" },
    ],
    cta: {
      available: "Get started",
      comingSoon: "Join waitlist",
      free: "Get started",
    },
  },
];

const pro = individualPlans.pro;
const proBeta = individualPlans["pro-beta"];
const proPlus = individualPlans["pro-plus"];
const plus = individualPlans.plus;

export const pricingTiers: Record<PricingTierId, PricingTierOption> = {
  free: {
    id: "free",
    label: "Free Plan",
    priceLabel: "Free",
    status: "available",
    ctaKind: "get_started",
    features: [
      "Access to Vault Verse",
      "Access to II.I socials",
      "Create an account",
      "Browse public work on /explore",
      "Public profile",
      "Desktop app download",
      "No credit card required",
    ],
  },
  /** Legacy alias: same SKU as Pro. */
  gos: {
    id: "gos",
    label: "Pro",
    monthlyUsd: PRO_MONTHLY_USD,
    status: "available",
    productCheckout: "pro",
    gosStart: true,
    ctaKind: "get_started",
    includesLabel: "Everything in Free Plan, plus:",
    features: [
      "GOS included (Seal, store, restore CAD sheets)",
      "No invite code required",
      "Private vaults for your own work",
      "Pay monthly for Geometry Object Store",
      "Account + Pro checkout path",
    ],
  },
  /** Legacy alias: same SKU as Pro Beta. */
  "beta-test": {
    id: "beta-test",
    label: "Pro Beta",
    monthlyUsd: PRO_BETA_MONTHLY_USD,
    status: "available",
    productCheckout: "pro-beta",
    checkout: true,
    inviteRequired: true,
    ctaKind: "join_beta",
    includesLabel: "Everything in Pro, plus:",
    features: [
      "GOS included (Seal, store, restore CAD sheets)",
      "All models with Pro Beta usage limits",
      "Invite code required (beta code)",
      "Private vaults for your own work",
      "Web workspace & version timeline",
    ],
  },
  pro: {
    id: "pro",
    label: "Pro",
    monthlyUsd: PRO_MONTHLY_USD,
    status: "available",
    productCheckout: "pro",
    ctaKind: "get_started",
    includesLabel: "Everything in Free Plan, plus:",
    features: [
      "GOS included (Seal, store, restore CAD sheets)",
      "No invite code required",
      "Private vaults for your own work",
      `Up to ${pro.vaults} vaults · ${Math.round(pro.storageBytes / (1024 ** 3))} GB storage`,
      "Pay monthly. Flat price, no extra fees at checkout",
    ],
  },
  "pro-beta": {
    id: "pro-beta",
    label: "Pro Beta",
    monthlyUsd: PRO_BETA_MONTHLY_USD,
    status: "available",
    productCheckout: "pro-beta",
    inviteRequired: true,
    ctaKind: "join_beta",
    includesLabel: "Everything in Pro, plus:",
    features: [
      "GOS included",
      `All models (${DOUD_MODEL_SET_PRICING_LABEL})`,
      `Model limits: ${proBeta.usageCaps!.monthly_suggest_calls} suggests / ${proBeta.usageCaps!.monthly_land_count} lands / mo`,
      `Up to ${proBeta.vaults} vaults · ${Math.round(proBeta.storageBytes / (1024 ** 3))} GB storage`,
      "Invite code required (beta code)",
    ],
  },
  "pro-plus": {
    id: "pro-plus",
    label: "Pro+",
    monthlyUsd: PRO_PLUS_MONTHLY_USD,
    status: "available",
    productCheckout: "pro-plus",
    inviteRequired: true,
    ctaKind: "get_started",
    includesLabel: "Everything in Pro Beta, plus:",
    features: [
      "GOS included",
      "All models with higher Pro+ limits",
      `Model limits: ${proPlus.usageCaps!.monthly_suggest_calls} suggests / ${proPlus.usageCaps!.monthly_land_count} lands / mo`,
      `Up to ${proPlus.vaults} vaults · ${Math.round(proPlus.storageBytes / (1024 ** 4))} TB storage`,
      "Invite code required (pro code)",
    ],
  },
  plus: {
    id: "plus",
    label: "Plus",
    monthlyUsd: PLUS_MONTHLY_USD,
    status: "available",
    productCheckout: "plus",
    inviteRequired: true,
    ctaKind: "get_started",
    includesLabel: "Everything in Pro+, plus:",
    features: [
      "GOS included",
      "All models with ultra Plus limits",
      `Model limits: ${plus.usageCaps!.monthly_suggest_calls} suggests / ${plus.usageCaps!.monthly_land_count} lands / mo`,
      `Up to ${plus.vaults} vaults · ${Math.round(plus.storageBytes / (1024 ** 4))} TB storage`,
      "Invite code required (plus code)",
    ],
  },
  "teams-core": {
    id: "teams-core",
    label: "Core",
    monthlyUsd: TEAMS_CORE_MONTHLY_USD,
    perUser: true,
    status: "available",
    productCheckout: "teams-core",
    inviteRequired: true,
    ctaKind: "get_started",
    includesLabel: `Studio seats with ${DOUD_MODEL_REWIND_COLLABORATE_LABEL}:`,
    features: [
      `${DOUD_MODEL_REWIND_COLLABORATE_LABEL} models`,
      "Team collaboration on shared timelines",
      "Private team vaults",
      "Invite code required at checkout",
      "No code? Join the Teams Core waitlist",
    ],
  },
  "teams-beta-core": {
    id: "teams-beta-core",
    label: "Beta Core",
    monthlyUsd: TEAMS_BETA_CORE_MONTHLY_USD,
    perUser: true,
    status: "available",
    productCheckout: "teams-beta-core",
    inviteRequired: true,
    ctaKind: "get_started",
    includesLabel: "Everything in Teams Core, plus:",
    features: [
      `Full model set: ${DOUD_MODEL_SET_PRICING_LABEL}`,
      "Team collaboration on shared timelines",
      "Private team vaults",
      "Invite code required at checkout",
      "No code? Join the Teams Beta Core waitlist",
    ],
  },
  "teams-standard": {
    id: "teams-standard",
    label: "Standard",
    perUser: true,
    status: "coming_soon",
    ctaKind: "waitlist",
    includesLabel: "Everything in Teams Beta Core, plus:",
    features: [
      "Shared team vaults at higher limits",
      "More collaboration & role-based access",
      "Channel-style studio coordination",
      "Details coming soon. Join waitlist",
    ],
  },
  "teams-premium": {
    id: "teams-premium",
    label: "Premium",
    monthlyUsd: TEAMS_PREMIUM_MONTHLY_USD,
    perUser: true,
    status: "available",
    productCheckout: "teams-premium",
    inviteRequired: true,
    ctaKind: "get_started",
    includesLabel: "Everything in Teams Beta Core, plus:",
    features: [
      "Full model set for the studio",
      "SSO / SAML (planned)",
      "Admin controls & audit trail (planned)",
      "Priority support lane",
      "Invite code required. No code? Join waitlist",
    ],
  },
  "teams-premium-pack5": {
    id: "teams-premium-pack5",
    label: "Core Plus · Team of 5",
    monthlyUsd: 300,
    status: "available",
    productCheckout: "teams-premium-pack5",
    inviteRequired: true,
    ctaKind: "get_started",
    includesLabel: "Discounted Core Plus team pack:",
    features: [
      "5 seats · $300/mo total ($60/seat)",
      `Full model set (${DOUD_MODEL_SET_PRICING_LABEL})`,
      "Single-use invite link · invite teammates after pay",
    ],
  },
  "enterprise-core": {
    id: "enterprise-core",
    label: "Core",
    priceLabel: "Custom",
    status: "available",
    ctaKind: "contact_sales",
    includesLabel: "GOS for enterprises:",
    features: [
      "GOS for enterprise orgs",
      "Org-wide Seal, store, restore path",
      "Sales-led onboarding",
      "Security and deployment conversation",
    ],
  },
  "enterprise-custom": {
    id: "enterprise-custom",
    label: "Custom",
    priceLabel: "Custom",
    status: "coming_soon",
    ctaKind: "waitlist",
    includesLabel: "Beyond Core GOS:",
    features: [
      "Other enterprise products and packs",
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

export function tierCtaLabel(tier: PricingTierOption, variant?: "auth" | "page" | "billing" | "choose"): string {
  if (variant === "choose") {
    if (tier.id === "free") return "Continue free";
    if (tier.id === "pro" || tier.productCheckout === "pro") return "Continue with Pro";
    if (tier.id === "pro-beta" || tier.productCheckout === "pro-beta") return "Continue with Pro Beta";
    if (tier.id === "pro-plus") return "Continue with Pro+";
    if (tier.id === "plus" && tier.productCheckout === "plus") return "Continue with Plus";
    if (tier.gosStart) return "Continue with Pro";
    if (tier.ctaKind === "contact_sales") return "Get started";
  }
  switch (tier.ctaKind) {
    case "get_started":
      return "Get started";
    case "join_beta":
      return "Join Pro Beta";
    case "contact_sales":
      return "Get started";
    case "waitlist":
    default:
      return "Join waitlist";
  }
}

export function buildCheckoutPath(params?: {
  cycle?: BillingCycle;
  invite?: string;
  canceled?: boolean;
  product?: CheckoutProduct;
}): string {
  const q = new URLSearchParams();
  const product = params?.product;
  if (
    product === "pro" ||
    product === "pro-beta" ||
    product === "pro-plus" ||
    product === "plus" ||
    product === "gos" ||
    product === "beta-test" ||
    product === "teams-core" ||
    product === "teams-beta-core" ||
    product === "teams-premium" ||
    product === "teams-premium-pack5"
  ) {
    q.set("product", product === "gos" ? "pro" : product === "beta-test" ? "pro-beta" : product);
  }
  if (params?.cycle === "yearly") q.set("cycle", "yearly");
  const invite = params?.invite?.trim();
  if (invite) q.set("invite", invite.toUpperCase());
  if (params?.canceled) q.set("canceled", "1");
  const suffix = q.toString();
  return suffix ? `/checkout?${suffix}` : "/checkout?product=pro";
}

export function checkoutPathForTier(tierId: PricingTierId, cycle: BillingCycle = "monthly"): string | null {
  const tier = pricingTiers[tierId];
  if (tier.productCheckout) {
    return buildCheckoutPath({
      product: tier.productCheckout,
      cycle:
        tier.productCheckout === "pro" ||
        tier.productCheckout === "teams-core" ||
        tier.productCheckout === "teams-beta-core" ||
        tier.productCheckout === "teams-premium" ||
        tier.productCheckout === "teams-premium-pack5"
          ? "monthly"
          : cycle,
    });
  }
  if (tierId === "gos" || tier.gosStart) return buildCheckoutPath({ product: "pro", cycle: "monthly" });
  if (tierId === "beta-test" || tier.checkout) {
    return buildCheckoutPath({ product: "pro-beta", cycle });
  }
  return null;
}

/** Href for a tier CTA (pricing grid / billing). */
export function tierCtaHref(
  tierId: PricingTierId,
  opts?: { cycle?: BillingCycle; isLoggedIn?: boolean },
): string {
  const tier = pricingTiers[tierId];
  const cycle = opts?.cycle ?? "monthly";

  if (tierId === "free") {
    return opts?.isLoggedIn ? "/workspace" : "/begin";
  }
  const path = checkoutPathForTier(tierId, cycle);
  if (path) return path;
  if (tier.ctaKind === "contact_sales") return CONTACT_SALES_PATH;
  return `/waitlist?tier=${encodeURIComponent(tierId)}`;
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
    answer: `Free is $0: Vault Verse, II.I socials, an account, and public browsing. Beta Student is $11.11 a month. Beta Individual is Pro $${PRO_MONTHLY_USD} (2x), Pro Plus $${PRO_PLUS_MONTHLY_USD} (5x), and Ultra $${PLUS_MONTHLY_USD} (20x). Beta Team is Core $${TEAMS_CORE_MONTHLY_USD}, Core Pro $${TEAMS_BETA_CORE_MONTHLY_USD}, and Core Plus $${TEAMS_PREMIUM_MONTHLY_USD} per user a month, at 2x, 5x, and 20x. Pro Plus, Ultra, and Team are invite only. No code? Join the waitlist. Enterprise is contact sales.`,
  },
  {
    id: "desktop-free",
    question: "Can I use the desktop app on Free?",
    answer:
      "Yes. Download Desk and sign in with the same account. Vault Verse and II.I socials stay on Free. Paid acting stays on a paid plan.",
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
      "Beta Team is Core (2x), Core Pro (5x), and Core Plus (20x). Each is invite only. Get started with a code, or join the waitlist if you do not have one. Enterprise is contact sales.",
  },
] as const;

/** Shown on checkout only not on pricing grid. */
export const pricingCheckoutFootnote = FLAT_PRICE_FOOTNOTE;
