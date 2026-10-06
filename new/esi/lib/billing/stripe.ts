import Stripe from "stripe";
import { env } from "@/config/env";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import { redeemInviteCode } from "@/lib/db/invite-codes";
import {
  inviteMetadata,
  resolveCheckoutInvite,
  trackCheckoutStarted,
} from "@/lib/billing/checkout-invite";
import { isMissingStripeCustomerError } from "@/lib/billing/checkout-guards";
import { buildCheckoutPath } from "@/lib/pricing/tiers";
import {
  applyPriceBuffer,
  grossUpForStripeFee,
  resolveBufferPercent,
  subtotalForCycle,
} from "@/lib/billing/checkout-estimate";
import {
  fetchUserSubscription,
  upsertUserSubscription,
} from "@/lib/db/subscriptions";
import { createCompanyRevenue } from "@/lib/db/company-finance";
import type { SubscriptionStatus } from "@/types/billing";
import { GOS_CORE_MONTHLY_USD, GOS_CORE_PRODUCT_KEY } from "@/lib/constants/gos";
import {
  getTeamsPlan,
  isTeamsPlanId,
  type TeamsPlanId,
} from "@/lib/pricing/teams-plans";

let stripeClient: Stripe | null = null;

export function isStripeConfigured(): boolean {
  // Individual flat checkouts resolve/create catalog products at runtime.
  // Catalog Price IDs remain optional when price_data is used.
  return Boolean(env.STRIPE_SECRET_KEY?.trim());
}

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY, {
      apiVersion: "2025-02-24.acacia",
    });
  }
  return stripeClient;
}

function appUrl(path: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

type StripeCustomerAddress = {
  country: string;
  state?: string;
  postal_code?: string;
  line1?: string;
  line2?: string;
  city?: string;
};

/**
 * Reuse a stored Stripe customer when it exists in the current key mode
 * (live vs test). If the ID is missing or from the other mode (common after
 * promoting test checkouts to tryesi.com), create a fresh customer instead.
 */
async function ensureStripeCustomer(params: {
  stripe: Stripe;
  userId: string;
  email: string;
  address: StripeCustomerAddress;
  existingCustomerId: string | null;
}): Promise<string> {
  const { stripe, userId, email, address, existingCustomerId } = params;

  if (existingCustomerId) {
    try {
      await stripe.customers.update(existingCustomerId, { address, email });
      return existingCustomerId;
    } catch (err) {
      if (!isMissingStripeCustomerError(err)) throw err;
    }
  }

  const customer = await stripe.customers.create({
    email,
    address,
    metadata: { user_id: userId },
  });
  return customer.id;
}

/** Stripe tax code for "Software as a service (SaaS) - business use". */
const SAAS_TAX_CODE = "txcd_10103001";

export type BillingAddress = {
  country?: string;
  state?: string;
  postalCode?: string;
  line1?: string;
  line2?: string;
  city?: string;
};

export type TaxPreview = {
  taxUsd: number;
  taxRatePercent: number;
  jurisdiction: string;
  active: boolean;
};

// Cache whether Stripe Tax calculation is activated for this account so we can
// skip automatic_tax (which would otherwise fail the whole subscription create)
// until the dashboard toggle is on. A negative result is only cached briefly so
// that activating Stripe Tax in the dashboard takes effect without a restart.
let stripeTaxActive: boolean | null = null;
let stripeTaxInactiveUntil = 0;
const TAX_INACTIVE_TTL_MS = 60_000;

function taxKnownInactive(): boolean {
  return stripeTaxActive === false && Date.now() < stripeTaxInactiveUntil;
}

function markTaxInactive() {
  stripeTaxActive = false;
  stripeTaxInactiveUntil = Date.now() + TAX_INACTIVE_TTL_MS;
}

function markTaxActive() {
  stripeTaxActive = true;
  stripeTaxInactiveUntil = 0;
}

function isTaxInactiveError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  const message = (err as { message?: string })?.message ?? "";
  return code === "stripe_tax_inactive" || /tax has not been activated/i.test(message);
}

/**
 * Calculates tax for an amount + billing address via Stripe Tax. Returns
 * { active:false, taxUsd:0 } if Stripe Tax isn't activated yet or the address
 * is too incomplete to locate, so callers can degrade gracefully.
 */
export async function previewTax(params: {
  amountUsd: number;
  address: BillingAddress;
}): Promise<TaxPreview> {
  const empty: TaxPreview = { taxUsd: 0, taxRatePercent: 0, jurisdiction: "", active: stripeTaxActive ?? false };
  if (params.amountUsd <= 0) return empty;
  if (taxKnownInactive()) return empty;

  const addr = params.address;
  if (!addr.country) return empty;

  const stripe = getStripe();
  try {
    const calc = await stripe.tax.calculations.create({
      currency: "usd",
      line_items: [
        {
          amount: Math.round(params.amountUsd * 100),
          reference: "esi-pro",
          tax_behavior: "exclusive",
          tax_code: SAAS_TAX_CODE,
        },
      ],
      customer_details: {
        address: {
          country: addr.country,
          state: addr.state || undefined,
          postal_code: addr.postalCode || undefined,
          line1: addr.line1 || undefined,
          city: addr.city || undefined,
        },
        address_source: "billing",
      },
    });
    markTaxActive();
    const taxUsd = (calc.tax_amount_exclusive ?? 0) / 100;
    const breakdown = calc.tax_breakdown?.[0];
    const pct = breakdown?.tax_rate_details?.percentage_decimal
      ? Number(breakdown.tax_rate_details.percentage_decimal)
      : 0;
    const jurisdiction =
      (breakdown as { jurisdiction?: { display_name?: string } } | undefined)?.jurisdiction
        ?.display_name ?? "";
    return { taxUsd, taxRatePercent: pct, jurisdiction, active: true };
  } catch (err) {
    if (isTaxInactiveError(err)) {
      markTaxInactive();
      return { ...empty, active: false };
    }
    // Incomplete address / unsupported location treat as no tax for now.
    return { ...empty, active: stripeTaxActive ?? false };
  }
}

export async function createBetaCheckoutSession(params: {
  userId: string;
  email: string;
  /** Optional. Public Beta Test / GOS does not require an invite. */
  inviteCode?: string | null;
  billingCycle?: "monthly" | "yearly";
  /** "hosted" redirects to Stripe; "embedded" returns a client_secret for inline checkout. */
  uiMode?: "hosted" | "embedded";
}): Promise<{ url?: string; clientSecret?: string }> {
  const resolved = await resolveCheckoutInvite(params.inviteCode);
  if (!resolved.ok) {
    if (resolved.reason === "complimentary_use_activate") {
      throw new Error("invite_complimentary_use_activate");
    }
    throw new Error(`invite_${resolved.reason}`);
  }
  const invite = resolved.invite;

  const cycle = params.billingCycle ?? "monthly";
  const priceId =
    cycle === "yearly" && env.STRIPE_PRICE_BETA_YEARLY?.trim()
      ? env.STRIPE_PRICE_BETA_YEARLY
      : env.STRIPE_PRICE_BETA_MONTHLY;

  if (cycle === "yearly" && !env.STRIPE_PRICE_BETA_YEARLY?.trim()) {
    throw new Error("yearly_not_configured");
  }

  const stripe = getStripe();
  const meta = inviteMetadata(invite);
  const uiMode = params.uiMode ?? "hosted";

  const common = {
    mode: "subscription" as const,
    customer_email: params.email,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: params.userId,
    metadata: {
      user_id: params.userId,
      invite_code_id: meta.invite_code_id ?? "",
      invite_code: meta.invite_code,
      cohort_id: meta.cohort_id,
      billing_cycle: cycle,
    },
    subscription_data: {
      metadata: {
        user_id: params.userId,
        invite_code_id: meta.invite_code_id ?? "",
      },
    },
  };

  if (uiMode === "embedded") {
    const session = await stripe.checkout.sessions.create({
      ...common,
      ui_mode: "embedded",
      return_url: appUrl("/account/plan?checkout=success&session_id={CHECKOUT_SESSION_ID}"),
    });

    await trackCheckoutStarted({ userId: params.userId, invite, billingCycle: cycle });

    if (!session.client_secret) {
      throw new Error("checkout_session_missing_client_secret");
    }
    return { clientSecret: session.client_secret };
  }

  const session = await stripe.checkout.sessions.create({
    ...common,
    success_url: appUrl("/account/plan?checkout=success"),
    cancel_url: appUrl(
      buildCheckoutPath({
        cycle: params.billingCycle ?? "monthly",
        invite: params.inviteCode?.trim() || undefined,
        canceled: true,
      })
    ),
  });

  await trackCheckoutStarted({
    userId: params.userId,
    invite,
    billingCycle: cycle,
  });

  if (!session.url) {
    throw new Error("checkout_session_missing_url");
  }
  return { url: session.url };
}

/**
 * Resolve or create the Stripe Product used for GOS price_data line items.
 * Prefers STRIPE_PRICE_GOS_MONTHLY when set; otherwise finds/creates a product
 * tagged metadata.esi_product=gos_core (so invoices say Esi GOS, not Beta).
 */
async function resolveGosCatalogProductId(stripe: Stripe): Promise<string> {
  const dedicatedPriceId = env.STRIPE_PRICE_GOS_MONTHLY?.trim();
  if (dedicatedPriceId) {
    const basePrice = await stripe.prices.retrieve(dedicatedPriceId);
    return typeof basePrice.product === "string" ? basePrice.product : basePrice.product.id;
  }

  try {
    const found = await stripe.products.search({
      query: `metadata['esi_product']:'${GOS_CORE_PRODUCT_KEY}' AND active:'true'`,
      limit: 1,
    });
    if (found.data[0]?.id) return found.data[0].id;
  } catch {
    // search may be unavailable on some accounts; fall through to create/list
  }

  const listed = await stripe.products.list({ limit: 100, active: true });
  const existing = listed.data.find(
    (p) => p.metadata?.esi_product === GOS_CORE_PRODUCT_KEY
  );
  if (existing?.id) return existing.id;

  const product = await stripe.products.create({
    name: "Esi GOS",
    description:
      "Geometry Object Store. Seal, store, and restore CAD sheets. Billed monthly.",
    metadata: { esi_product: GOS_CORE_PRODUCT_KEY },
  });

  // Catalog list price ($10). Checkout still charges fee-grossed price_data amounts.
  await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: Math.round(GOS_CORE_MONTHLY_USD * 100),
    recurring: { interval: "month" },
    tax_behavior: "inclusive",
    metadata: { esi_product: GOS_CORE_PRODUCT_KEY, role: "list_price" },
  });

  return product.id;
}

function gosChargeableMonthly(): {
  subtotalUsd: number;
  bufferUsd: number;
  bufferPercent: number;
  processingFeeUsd: number;
  chargeableUsd: number;
  unitAmount: number;
} {
  const subtotalUsd = subtotalForCycle("monthly", GOS_CORE_MONTHLY_USD);
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);
  const { bufferUsd, bufferedSubtotalUsd } = applyPriceBuffer(subtotalUsd, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
  return {
    subtotalUsd,
    bufferUsd,
    bufferPercent,
    processingFeeUsd,
    chargeableUsd,
    unitAmount: Math.round(chargeableUsd * 100),
  };
}

/**
 * Public GOS Core monthly checkout (hosted Stripe). Same fee math as Payment Element.
 * No beta invite code.
 */
export async function createGosCoreCheckoutSession(params: {
  userId: string;
  email: string;
  uiMode?: "hosted" | "embedded";
}): Promise<{ url?: string; clientSecret?: string }> {
  const { GOS_CORE_CHECKOUT_SUCCESS_PATH } = await import("@/lib/constants/gos");

  const stripe = getStripe();
  const productId = await resolveGosCatalogProductId(stripe);
  const { subtotalUsd, processingFeeUsd, unitAmount } = gosChargeableMonthly();
  const uiMode = params.uiMode ?? "hosted";
  const cancelPath = buildCheckoutPath({ product: "gos", canceled: true });

  const common = {
    mode: "subscription" as const,
    customer_email: params.email,
    line_items: [
      {
        price_data: {
          currency: "usd",
          product: productId,
          unit_amount: unitAmount,
          recurring: { interval: "month" as const },
          tax_behavior: "inclusive" as const,
        },
        quantity: 1,
      },
    ],
    client_reference_id: params.userId,
    metadata: {
      user_id: params.userId,
      product: GOS_CORE_PRODUCT_KEY,
      billing_cycle: "monthly",
      subtotal_usd: subtotalUsd.toFixed(2),
      processing_fee_usd: processingFeeUsd.toFixed(2),
    },
    subscription_data: {
      metadata: {
        user_id: params.userId,
        product: GOS_CORE_PRODUCT_KEY,
      },
    },
  };

  if (uiMode === "embedded") {
    const session = await stripe.checkout.sessions.create({
      ...common,
      ui_mode: "embedded",
      return_url: appUrl(
        `${GOS_CORE_CHECKOUT_SUCCESS_PATH}&session_id={CHECKOUT_SESSION_ID}`
      ),
    });
    await insertAnalyticsEventAdmin({
      user_id: params.userId,
      event: "gos.checkout.started",
      props: { product: GOS_CORE_PRODUCT_KEY, billing_cycle: "monthly", ui: "embedded" },
    });
    if (!session.client_secret) {
      throw new Error("checkout_session_missing_client_secret");
    }
    return { clientSecret: session.client_secret };
  }

  const session = await stripe.checkout.sessions.create({
    ...common,
    success_url: appUrl(GOS_CORE_CHECKOUT_SUCCESS_PATH),
    cancel_url: appUrl(cancelPath),
  });

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "gos.checkout.started",
    props: { product: GOS_CORE_PRODUCT_KEY, billing_cycle: "monthly", ui: "hosted" },
  });

  if (!session.url) {
    throw new Error("checkout_session_missing_url");
  }
  return { url: session.url };
}

/**
 * GOS Payment Element intent (same UI as Beta checkout, GOS base price + service fee + processing).
 * No invite required.
 */
export async function createGosSubscriptionIntent(params: {
  userId: string;
  email: string;
  inviteCode?: string | null;
  address?: BillingAddress;
}): Promise<{ clientSecret: string; subscriptionId: string; amountUsd: number }> {
  const resolved = await resolveCheckoutInvite(params.inviteCode);
  if (!resolved.ok) {
    if (resolved.reason === "complimentary_use_activate") {
      throw new Error("invite_complimentary_use_activate");
    }
    throw new Error(`invite_${resolved.reason}`);
  }
  const invite = resolved.invite;
  const meta = inviteMetadata(invite);

  const stripe = getStripe();
  const productId = await resolveGosCatalogProductId(stripe);
  const { subtotalUsd, processingFeeUsd, chargeableUsd, unitAmount } = gosChargeableMonthly();

  const address = params.address ?? {};
  const stripeAddress = {
    country: address.country || "US",
    state: address.state || undefined,
    postal_code: address.postalCode || undefined,
    line1: address.line1 || undefined,
    line2: address.line2 || undefined,
    city: address.city || undefined,
  };

  const existing = await fetchUserSubscription(params.userId);
  const customerId = await ensureStripeCustomer({
    stripe,
    userId: params.userId,
    email: params.email,
    address: stripeAddress,
    existingCustomerId: existing?.stripe_customer_id ?? null,
  });

  try {
    const incompletes = await stripe.subscriptions.list({
      customer: customerId,
      status: "incomplete",
      limit: 20,
    });
    await Promise.all(
      incompletes.data.map((sub) => stripe.subscriptions.cancel(sub.id).catch(() => null))
    );
  } catch {
    // best-effort cleanup
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [
      {
        price_data: {
          currency: "usd",
          product: productId,
          unit_amount: unitAmount,
          recurring: { interval: "month" },
          tax_behavior: "inclusive",
        },
        quantity: 1,
      },
    ],
    automatic_tax: { enabled: false },
    payment_behavior: "default_incomplete",
    payment_settings: {
      save_default_payment_method: "on_subscription",
      payment_method_types: ["card"],
    },
    expand: ["latest_invoice.payment_intent"],
    metadata: {
      user_id: params.userId,
      product: GOS_CORE_PRODUCT_KEY,
      invite_code_id: meta.invite_code_id ?? "",
      invite_code: meta.invite_code,
      cohort_id: meta.cohort_id,
      billing_cycle: "monthly",
      subtotal_usd: subtotalUsd.toFixed(2),
      processing_fee_usd: processingFeeUsd.toFixed(2),
      tax_usd: "0.00",
      tax_jurisdiction: "",
    },
  });

  await upsertUserSubscription({
    user_id: params.userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: mapStripeSubscriptionStatus(subscription.status),
    invite_code_id: meta.invite_code_id ?? null,
  });

  const invoice = subscription.latest_invoice as Stripe.Invoice | null;
  const paymentIntent =
    invoice && typeof invoice !== "string"
      ? (invoice.payment_intent as Stripe.PaymentIntent | null)
      : null;

  if (!paymentIntent?.client_secret) {
    throw new Error("subscription_missing_client_secret");
  }

  const amountUsd =
    invoice && typeof invoice !== "string" && invoice.total != null
      ? invoice.total / 100
      : chargeableUsd;

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "gos.checkout.started",
    props: {
      product: GOS_CORE_PRODUCT_KEY,
      billing_cycle: "monthly",
      ui: "elements",
      amount_usd: amountUsd,
    },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    subscriptionId: subscription.id,
    amountUsd,
  };
}

/**
 * Resolve or create Stripe Product for a Teams SKU price_data line items.
 */
async function resolveTeamsCatalogProductId(
  stripe: Stripe,
  planId: TeamsPlanId
): Promise<string> {
  const plan = getTeamsPlan(planId);
  const productKey = plan.stripeProductKey;
  try {
    const found = await stripe.products.search({
      query: `metadata['esi_product']:'${productKey}' AND active:'true'`,
      limit: 1,
    });
    if (found.data[0]?.id) return found.data[0].id;
  } catch {
    // search may be unavailable; fall through
  }

  const listed = await stripe.products.list({ limit: 100, active: true });
  const existing = listed.data.find((p) => p.metadata?.esi_product === productKey);
  if (existing?.id) return existing.id;

  const product = await stripe.products.create({
    name: `Esi ${plan.label}`,
    description: plan.checkoutDescription,
    metadata: {
      esi_product: productKey,
      esi_model_access: plan.modelAccess,
    },
  });

  await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: Math.round(plan.monthlyUsd * 100),
    recurring: { interval: "month" },
    tax_behavior: "inclusive",
    metadata: {
      esi_product: productKey,
      esi_model_access: plan.modelAccess,
      role: "list_price",
    },
  });

  return product.id;
}

function teamsChargeableMonthly(planId: TeamsPlanId): {
  subtotalUsd: number;
  processingFeeUsd: number;
  chargeableUsd: number;
  unitAmount: number;
} {
  const plan = getTeamsPlan(planId);
  const subtotalUsd = subtotalForCycle("monthly", plan.monthlyUsd);
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);
  const { bufferedSubtotalUsd } = applyPriceBuffer(subtotalUsd, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
  return {
    subtotalUsd,
    processingFeeUsd,
    chargeableUsd,
    unitAmount: Math.round(chargeableUsd * 100),
  };
}

function teamsSubscriptionMeta(
  planId: TeamsPlanId,
  userId: string,
  subtotalUsd: number,
  processingFeeUsd: number,
  inviteCodeId?: string | null
) {
  const plan = getTeamsPlan(planId);
  return {
    user_id: userId,
    product: plan.stripeProductKey,
    billing_cycle: "monthly",
    seats: "1",
    includes_doud: "1",
    storage_gb_per_seat: "50",
    geometry_builds_per_seat: "500",
    esi_model_access: plan.modelAccess,
    subtotal_usd: subtotalUsd.toFixed(2),
    processing_fee_usd: processingFeeUsd.toFixed(2),
    ...(inviteCodeId ? { invite_code_id: inviteCodeId } : {}),
  };
}

/**
 * Teams hosted/embedded Checkout (fee math + invite required).
 */
export async function createTeamsCheckoutSession(params: {
  userId: string;
  email: string;
  planId: TeamsPlanId;
  inviteCode?: string | null;
  uiMode?: "hosted" | "embedded";
}): Promise<{ url?: string; clientSecret?: string }> {
  if (!isTeamsPlanId(params.planId)) {
    throw new Error("invalid_teams_plan");
  }
  const resolved = await resolveCheckoutInvite(params.inviteCode, params.planId);
  if (!resolved.ok) {
    if (resolved.reason === "complimentary_use_activate") {
      throw new Error("invite_complimentary_use_activate");
    }
    throw new Error(`invite_${resolved.reason}`);
  }
  if (!resolved.invite) {
    throw new Error("invite_missing");
  }

  const plan = getTeamsPlan(params.planId);
  const stripe = getStripe();
  const productId = await resolveTeamsCatalogProductId(stripe, params.planId);
  const { subtotalUsd, processingFeeUsd, unitAmount } = teamsChargeableMonthly(params.planId);
  const uiMode = params.uiMode ?? "hosted";
  const cancelPath = buildCheckoutPath({
    product: params.planId,
    canceled: true,
    invite: resolved.invite.code,
  });
  const meta = teamsSubscriptionMeta(
    params.planId,
    params.userId,
    subtotalUsd,
    processingFeeUsd,
    resolved.invite.id
  );

  const common = {
    mode: "subscription" as const,
    customer_email: params.email,
    line_items: [
      {
        price_data: {
          currency: "usd",
          product: productId,
          unit_amount: unitAmount,
          recurring: { interval: "month" as const },
          tax_behavior: "inclusive" as const,
        },
        quantity: 1,
      },
    ],
    client_reference_id: params.userId,
    metadata: meta,
    subscription_data: {
      metadata: meta,
    },
  };

  if (uiMode === "embedded") {
    const session = await stripe.checkout.sessions.create({
      ...common,
      ui_mode: "embedded",
      return_url: appUrl(`${plan.successPath}&session_id={CHECKOUT_SESSION_ID}`),
    });
    await insertAnalyticsEventAdmin({
      user_id: params.userId,
      event: "teams.checkout.started",
      props: {
        product: plan.stripeProductKey,
        billing_cycle: "monthly",
        ui: "embedded",
      },
    });
    if (!session.client_secret) {
      throw new Error("checkout_session_missing_client_secret");
    }
    return { clientSecret: session.client_secret };
  }

  const session = await stripe.checkout.sessions.create({
    ...common,
    success_url: appUrl(plan.successPath),
    cancel_url: appUrl(cancelPath),
  });

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "teams.checkout.started",
    props: { product: plan.stripeProductKey, billing_cycle: "monthly", ui: "hosted" },
  });

  if (!session.url) {
    throw new Error("checkout_session_missing_url");
  }
  return { url: session.url };
}

/** @deprecated use createTeamsCheckoutSession */
export async function createTeamsCoreCheckoutSession(params: {
  userId: string;
  email: string;
  inviteCode?: string | null;
  uiMode?: "hosted" | "embedded";
}): Promise<{ url?: string; clientSecret?: string }> {
  return createTeamsCheckoutSession({ ...params, planId: "teams-core" });
}

/**
 * Teams Payment Element intent (list + service fee + processing). Invite required.
 */
export async function createTeamsSubscriptionIntent(params: {
  userId: string;
  email: string;
  planId: TeamsPlanId;
  inviteCode?: string | null;
  address?: BillingAddress;
}): Promise<{ clientSecret: string; subscriptionId: string; amountUsd: number }> {
  if (!isTeamsPlanId(params.planId)) {
    throw new Error("invalid_teams_plan");
  }
  const resolved = await resolveCheckoutInvite(params.inviteCode, params.planId);
  if (!resolved.ok) {
    if (resolved.reason === "complimentary_use_activate") {
      throw new Error("invite_complimentary_use_activate");
    }
    throw new Error(`invite_${resolved.reason}`);
  }
  if (!resolved.invite) {
    throw new Error("invite_missing");
  }

  const plan = getTeamsPlan(params.planId);
  const stripe = getStripe();
  const productId = await resolveTeamsCatalogProductId(stripe, params.planId);
  const { subtotalUsd, processingFeeUsd, chargeableUsd, unitAmount } = teamsChargeableMonthly(
    params.planId
  );

  const address = params.address ?? {};
  const stripeAddress = {
    country: address.country || "US",
    state: address.state || undefined,
    postal_code: address.postalCode || undefined,
    line1: address.line1 || undefined,
    line2: address.line2 || undefined,
    city: address.city || undefined,
  };

  const existing = await fetchUserSubscription(params.userId);
  const customerId = await ensureStripeCustomer({
    stripe,
    userId: params.userId,
    email: params.email,
    address: stripeAddress,
    existingCustomerId: existing?.stripe_customer_id ?? null,
  });

  try {
    const incompletes = await stripe.subscriptions.list({
      customer: customerId,
      status: "incomplete",
      limit: 20,
    });
    await Promise.all(
      incompletes.data.map((sub) => stripe.subscriptions.cancel(sub.id).catch(() => null))
    );
  } catch {
    // best-effort cleanup
  }

  const meta = teamsSubscriptionMeta(
    params.planId,
    params.userId,
    subtotalUsd,
    processingFeeUsd,
    resolved.invite.id
  );

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [
      {
        price_data: {
          currency: "usd",
          product: productId,
          unit_amount: unitAmount,
          recurring: { interval: "month" },
          tax_behavior: "inclusive",
        },
        quantity: 1,
      },
    ],
    automatic_tax: { enabled: false },
    payment_behavior: "default_incomplete",
    payment_settings: {
      save_default_payment_method: "on_subscription",
      payment_method_types: ["card"],
    },
    expand: ["latest_invoice.payment_intent"],
    metadata: {
      ...meta,
      tax_usd: "0.00",
      tax_jurisdiction: "",
    },
  });

  await upsertUserSubscription({
    user_id: params.userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: mapStripeSubscriptionStatus(subscription.status),
    invite_code_id: resolved.invite.id,
    product: plan.stripeProductKey,
  });

  const invoice = subscription.latest_invoice as Stripe.Invoice | null;
  const paymentIntent =
    invoice && typeof invoice !== "string"
      ? (invoice.payment_intent as Stripe.PaymentIntent | null)
      : null;

  if (!paymentIntent?.client_secret) {
    throw new Error("subscription_missing_client_secret");
  }

  const amountUsd =
    invoice && typeof invoice !== "string" && invoice.total != null
      ? invoice.total / 100
      : chargeableUsd;

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "teams.checkout.started",
    props: {
      product: plan.stripeProductKey,
      billing_cycle: "monthly",
      ui: "elements",
      amount_usd: amountUsd,
    },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    subscriptionId: subscription.id,
    amountUsd,
  };
}

/** @deprecated use createTeamsSubscriptionIntent */
export async function createTeamsCoreSubscriptionIntent(params: {
  userId: string;
  email: string;
  inviteCode?: string | null;
  address?: BillingAddress;
}): Promise<{ clientSecret: string; subscriptionId: string; amountUsd: number }> {
  return createTeamsSubscriptionIntent({ ...params, planId: "teams-core" });
}

/**
 * Creates a subscription with an incomplete first invoice and returns the
 * PaymentIntent client secret so the browser can confirm payment inline using
 * the Stripe Payment Element (no redirect, fully styled inside our own page).
 */
export async function createBetaSubscriptionIntent(params: {
  userId: string;
  email: string;
  /** Optional. Public Beta Test / GOS does not require an invite. */
  inviteCode?: string | null;
  billingCycle?: "monthly" | "yearly";
  address?: BillingAddress;
}): Promise<{ clientSecret: string; subscriptionId: string; amountUsd: number }> {
  const resolved = await resolveCheckoutInvite(params.inviteCode);
  if (!resolved.ok) {
    if (resolved.reason === "complimentary_use_activate") {
      throw new Error("invite_complimentary_use_activate");
    }
    throw new Error(`invite_${resolved.reason}`);
  }
  const invite = resolved.invite;

  const cycle = params.billingCycle ?? "monthly";
  const priceId =
    cycle === "yearly" && env.STRIPE_PRICE_BETA_YEARLY?.trim()
      ? env.STRIPE_PRICE_BETA_YEARLY
      : env.STRIPE_PRICE_BETA_MONTHLY;

  if (cycle === "yearly" && !env.STRIPE_PRICE_BETA_YEARLY?.trim()) {
    throw new Error("yearly_not_configured");
  }

  const stripe = getStripe();
  const meta = inviteMetadata(invite);

  // Base price + optional revenue margin ("service fee", not tax), grossed up
  // so Stripe's processing fee is recovered. Beta is all-in no sales tax added.
  const subtotalUsd = subtotalForCycle(cycle);
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);
  const { bufferedSubtotalUsd } = applyPriceBuffer(subtotalUsd, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
  const unitAmount = Math.round(chargeableUsd * 100);

  // Reuse the configured price's product so we don't clutter the Stripe
  // catalog with a new product on every checkout.
  const basePrice = await stripe.prices.retrieve(priceId);
  const productId =
    typeof basePrice.product === "string" ? basePrice.product : basePrice.product.id;
  const interval: "month" | "year" = cycle === "yearly" ? "year" : "month";

  const address = params.address ?? {};
  const stripeAddress = {
    country: address.country || "US",
    state: address.state || undefined,
    postal_code: address.postalCode || undefined,
    line1: address.line1 || undefined,
    line2: address.line2 || undefined,
    city: address.city || undefined,
  };

  // Beta checkout is all-in at chargeableUsd do not add Stripe Tax on top.
  const existing = await fetchUserSubscription(params.userId);
  const customerId = await ensureStripeCustomer({
    stripe,
    userId: params.userId,
    email: params.email,
    address: stripeAddress,
    existingCustomerId: existing?.stripe_customer_id ?? null,
  });

  // Drop leftover incomplete attempts so the customer isn't stuck with
  // dozens of abandoned Payment Element intents from prior checkouts.
  try {
    const incompletes = await stripe.subscriptions.list({
      customer: customerId,
      status: "incomplete",
      limit: 20,
    });
    await Promise.all(
      incompletes.data.map((sub) =>
        stripe.subscriptions.cancel(sub.id).catch(() => null)
      )
    );
  } catch {
    // best-effort cleanup
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [
      {
        price_data: {
          currency: "usd",
          product: productId,
          unit_amount: unitAmount,
          recurring: { interval },
          tax_behavior: "inclusive",
        },
        quantity: 1,
      },
    ],
    automatic_tax: { enabled: false },
    payment_behavior: "default_incomplete",
    // Card-only keeps Payment Element simple and avoids wallet iframes
    // (Cash App / Amazon Pay) covering card inputs in the narrow checkout column.
    payment_settings: {
      save_default_payment_method: "on_subscription",
      payment_method_types: ["card"],
    },
    expand: ["latest_invoice.payment_intent"],
    metadata: {
      user_id: params.userId,
      invite_code_id: meta.invite_code_id ?? "",
      invite_code: meta.invite_code,
      cohort_id: meta.cohort_id,
      billing_cycle: cycle,
      subtotal_usd: subtotalUsd.toFixed(2),
      processing_fee_usd: processingFeeUsd.toFixed(2),
      tax_usd: "0.00",
      tax_jurisdiction: "",
    },
  });

  await upsertUserSubscription({
    user_id: params.userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: mapStripeSubscriptionStatus(subscription.status),
    invite_code_id: meta.invite_code_id ?? null,
  });

  const invoice = subscription.latest_invoice as Stripe.Invoice | null;
  const paymentIntent =
    invoice && typeof invoice !== "string"
      ? (invoice.payment_intent as Stripe.PaymentIntent | null)
      : null;

  if (!paymentIntent?.client_secret) {
    throw new Error("subscription_missing_client_secret");
  }

  const amountUsd =
    invoice && typeof invoice !== "string" && invoice.total != null
      ? invoice.total / 100
      : chargeableUsd;

  await trackCheckoutStarted({ userId: params.userId, invite, billingCycle: cycle });

  return {
    clientSecret: paymentIntent.client_secret,
    subscriptionId: subscription.id,
    amountUsd,
  };
}

export async function createCustomerPortalSession(params: {
  stripeCustomerId: string;
}): Promise<{ url: string }> {
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: params.stripeCustomerId,
    return_url: appUrl("/account/plan"),
  });
  return { url: session.url };
}

function mapStripeSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case "active":
    case "past_due":
    case "canceled":
    case "incomplete":
    case "incomplete_expired":
    case "trialing":
    case "unpaid":
      return status;
    default:
      return "incomplete";
  }
}

async function syncSubscriptionFromStripe(
  subscription: Stripe.Subscription,
  userIdHint?: string | null
): Promise<void> {
  const { applyStripeSubscriptionMirror } = await import(
    "@/lib/billing/reconcile-stripe-subscriptions"
  );
  await applyStripeSubscriptionMirror(subscription, userIdHint);
  try {
    const { mirrorSeatsFromStripeSubscription } = await import("@/lib/billing/sync-team-seats");
    await mirrorSeatsFromStripeSubscription(subscription);
  } catch {
    // Team tables may be missing on a host that has not migrated yet.
  }
}

/**
 * Pull the user's Stripe subscription and sync DB + redeem invite.
 * Used after Payment Element success so beta unlocks even if the webhook is slow.
 */
export async function fulfillUserPaidSubscription(params: {
  userId: string;
  subscriptionId?: string | null;
  email?: string | null;
}): Promise<{ active: boolean; status: SubscriptionStatus | null }> {
  const { reconcileUserSubscriptionFromStripe } = await import(
    "@/lib/billing/reconcile-stripe-subscriptions"
  );

  const reconciled = await reconcileUserSubscriptionFromStripe({
    userId: params.userId,
    email: params.email,
    subscriptionId: params.subscriptionId,
  });

  if (reconciled.synced) {
    return { active: reconciled.active, status: reconciled.status };
  }

  // Legacy path: explicit subscription id from Payment Element return URL.
  const stripe = getStripe();
  const existing = await fetchUserSubscription(params.userId);
  let subscriptionId =
    params.subscriptionId?.trim() || existing?.stripe_subscription_id || null;

  if (!subscriptionId && existing?.stripe_customer_id) {
    const listed = await stripe.subscriptions.list({
      customer: existing.stripe_customer_id,
      status: "all",
      limit: 10,
    });
    const preferred =
      listed.data.find((s) => s.status === "active" || s.status === "trialing") ||
      listed.data.find((s) => s.status === "incomplete") ||
      listed.data[0];
    subscriptionId = preferred?.id ?? null;
  }

  if (!subscriptionId) {
    return { active: reconciled.active, status: reconciled.status ?? existing?.status ?? null };
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  await syncSubscriptionFromStripe(subscription, params.userId);

  const inviteCodeId = subscription.metadata.invite_code_id;
  const status = mapStripeSubscriptionStatus(subscription.status);
  const active = status === "active" || status === "trialing";
  if (active && inviteCodeId) {
    try {
      await redeemInviteCode(inviteCodeId, params.userId);
    } catch {
      // already redeemed
    }
  }

  return { active, status };
}

export async function handleStripeWebhook(
  rawBody: string,
  signature: string
): Promise<{ received: true }> {
  const stripe = getStripe();
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
  }

  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.client_reference_id ?? session.metadata?.user_id;
      if (!userId || !session.subscription) break;

      const subscription = await stripe.subscriptions.retrieve(String(session.subscription));
      await syncSubscriptionFromStripe(subscription, userId);

      const inviteCodeId = session.metadata?.invite_code_id;
      if (inviteCodeId) {
        try {
          await redeemInviteCode(inviteCodeId, userId);
        } catch {
          // Already redeemed idempotent webhook retry
        }
      }

      await insertAnalyticsEventAdmin({
        user_id: userId,
        event: "beta.checkout.completed",
        props: { stripe_subscription_id: subscription.id },
        cohort_id: session.metadata?.cohort_id ?? null,
        invite_code_id: inviteCodeId ?? null,
        subscription_status: subscription.status,
      });
      break;
    }
    case "payment_intent.succeeded": {
      // Belt-and-suspenders for Payment Element: invoice.paid usually fires first,
      // but syncing here covers delayed invoice webhooks.
      const pi = event.data.object as Stripe.PaymentIntent;
      const invoiceId =
        typeof pi.invoice === "string" ? pi.invoice : pi.invoice?.id ?? null;
      if (!invoiceId) break;
      const invoice = await stripe.invoices.retrieve(invoiceId);
      if (!invoice.subscription) break;
      const subscription = await stripe.subscriptions.retrieve(String(invoice.subscription));
      const userId = subscription.metadata.user_id;
      await syncSubscriptionFromStripe(subscription, userId);
      const inviteCodeId = subscription.metadata.invite_code_id;
      if (userId && inviteCodeId && (subscription.status === "active" || subscription.status === "trialing")) {
        try {
          await redeemInviteCode(inviteCodeId, userId);
        } catch {
          // already redeemed
        }
      }
      break;
    }
    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      if (!invoice.subscription) break;
      const subscription = await stripe.subscriptions.retrieve(String(invoice.subscription));
      const userId = subscription.metadata.user_id;
      await syncSubscriptionFromStripe(subscription, userId);

      const inviteCodeId = subscription.metadata.invite_code_id;
      // First payment of a Payment Element subscription (no Checkout Session):
      // redeem the invite and record completion here.
      if (userId && invoice.billing_reason === "subscription_create") {
        if (inviteCodeId) {
          try {
            await redeemInviteCode(inviteCodeId, userId);
          } catch {
            // Already redeemed / reusable idempotent webhook retry
          }
        }
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.checkout.completed",
          props: { stripe_subscription_id: subscription.id, invoice_id: invoice.id },
          cohort_id: subscription.metadata.cohort_id ?? null,
          invite_code_id: inviteCodeId ?? null,
          subscription_status: subscription.status,
        });
      }

      if (userId && invoice.billing_reason === "subscription_cycle") {
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.subscription.renewed",
          props: { invoice_id: invoice.id },
          subscription_status: subscription.status,
        });
      }

      // Route beta cash into company revenue ledger (idempotent on invoice id).
      // Runs alongside Head Lead payroll OPEX when you mark leads paid.
      try {
        const amountPaid =
          typeof invoice.amount_paid === "number" ? invoice.amount_paid : Number(invoice.total ?? 0);
        if (amountPaid > 0 && invoice.id) {
          const receivedOn = invoice.status_transitions?.paid_at
            ? new Date(invoice.status_transitions.paid_at * 1000).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);
          await createCompanyRevenue({
            source: "stripe",
            category: "beta_subscription",
            description: `Beta subscription · ${invoice.billing_reason ?? "invoice"}`,
            amount_cents: amountPaid,
            currency: (invoice.currency ?? "usd").toUpperCase(),
            received_on: receivedOn,
            stripe_invoice_id: invoice.id,
            stripe_subscription_id: subscription.id,
            stripe_customer_id:
              typeof invoice.customer === "string"
                ? invoice.customer
                : invoice.customer?.id ?? null,
            user_id: userId ?? null,
            invite_code_id: inviteCodeId ?? null,
            cohort_id: subscription.metadata.cohort_id ?? null,
            invoice_url: invoice.hosted_invoice_url ?? invoice.invoice_pdf ?? null,
            notes: `Auto-posted from Stripe invoice.paid · sub ${subscription.id}`,
          });
        }
      } catch {
        // Ledger table may be missing pre-migration; never fail the webhook.
      }
      break;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      if (!invoice.subscription) break;
      const subscription = await stripe.subscriptions.retrieve(String(invoice.subscription));
      const userId = subscription.metadata.user_id;
      await syncSubscriptionFromStripe(subscription, userId);
      if (userId) {
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.subscription.payment_failed",
          props: { invoice_id: invoice.id },
          subscription_status: subscription.status,
        });
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      await syncSubscriptionFromStripe(subscription, subscription.metadata.user_id);

      const userId = subscription.metadata.user_id;
      if (userId && event.type === "customer.subscription.deleted") {
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.subscription.canceled",
          subscription_status: "canceled",
        });
      }
      break;
    }
    default:
      break;
  }

  return { received: true };
}
