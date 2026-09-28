import type Stripe from "stripe";
import {
  canCancelPlan,
  cardBrandLabel,
  describePlanProduct,
  formatBillingDate,
  formatBillingRange,
  formatInvoiceAmount,
  formatInvoiceDate,
  formatUsdFromCents,
  includedUsageRows,
  invoiceStatusView,
  priceCompact,
  priceWords,
  type BillingDesk,
  type BillingEstimateLine,
  type BillingInvoiceView,
} from "@/lib/billing/billing-desk";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage-types";
import type { UserSubscriptionRow } from "@/types/billing";

type LoadInput = {
  email: string;
  displayName: string;
  subscription: UserSubscriptionRow | null;
  usage: DashboardUsageSnapshot;
};

function periodUnix(sub: Stripe.Subscription, field: "start" | "end"): number | null {
  const top = field === "start" ? sub.current_period_start : sub.current_period_end;
  if (typeof top === "number") return top;
  const item = sub.items?.data?.[0] as { current_period_start?: number; current_period_end?: number } | undefined;
  const nested = field === "start" ? item?.current_period_start : item?.current_period_end;
  return typeof nested === "number" ? nested : null;
}

function cardFromPaymentMethod(
  pm: Stripe.PaymentMethod | string | null | undefined
): { brand: string; last4: string } | null {
  if (!pm || typeof pm === "string" || pm.type !== "card" || !pm.card?.last4) return null;
  return { brand: cardBrandLabel(pm.card.brand), last4: pm.card.last4 };
}

function addressLines(address: Stripe.Address | null | undefined): string[] {
  if (!address) return [];
  const lines: string[] = [];
  if (address.line1) lines.push(address.line1);
  if (address.line2) lines.push(address.line2);
  const locality = [address.city, [address.state, address.postal_code].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  const cityLine = [locality, address.country].filter(Boolean).join(" ");
  if (cityLine) lines.push(cityLine);
  return lines;
}

async function upcomingInvoice(
  stripe: Stripe,
  customer: string,
  subscription: string
): Promise<Stripe.Invoice | null> {
  const invoices = stripe.invoices as unknown as {
    retrieveUpcoming?: (params: { customer: string; subscription: string }) => Promise<Stripe.Invoice>;
    createPreview?: (params: { customer: string; subscription: string }) => Promise<Stripe.Invoice>;
  };
  try {
    if (typeof invoices.createPreview === "function") {
      return await invoices.createPreview({ customer, subscription });
    }
    if (typeof invoices.retrieveUpcoming === "function") {
      return await invoices.retrieveUpcoming({ customer, subscription });
    }
  } catch {
    return null;
  }
  return null;
}

function estimateFromInvoice(invoice: Stripe.Invoice, planLabel: string): {
  lines: BillingEstimateLine[];
  totalLabel: string | null;
} {
  const lines: BillingEstimateLine[] = [];
  for (const line of invoice.lines?.data ?? []) {
    const label = line.description?.trim() || planLabel;
    lines.push({ label, amountLabel: formatUsdFromCents(line.amount ?? 0) });
  }
  const discounts = invoice.total_discount_amounts ?? [];
  for (const discount of discounts) {
    if (!discount.amount) continue;
    lines.push({
      label: "Discount",
      amountLabel: formatUsdFromCents(-discount.amount),
    });
  }
  const tax = typeof invoice.tax === "number" ? invoice.tax : 0;
  if (tax) lines.push({ label: "Tax", amountLabel: formatUsdFromCents(tax) });
  const total = typeof invoice.total === "number" ? invoice.total : null;
  return {
    lines,
    totalLabel: total == null ? null : formatUsdFromCents(total),
  };
}

function mapInvoice(invoice: Stripe.Invoice, planLabel: string, nowMs: number): BillingInvoiceView {
  const view = invoiceStatusView(invoice.status, invoice.due_date ?? null, nowMs);
  const line = invoice.lines?.data?.[0];
  const description =
    line?.description?.trim() ||
    invoice.description?.trim() ||
    (invoice.period_start
      ? `${planLabel} for cycle starting ${formatBillingDate(invoice.period_start)}`
      : planLabel);
  const href = invoice.hosted_invoice_url || invoice.invoice_pdf || null;
  return {
    id: invoice.id,
    dateLabel: formatInvoiceDate(invoice.created),
    description,
    status: view.status,
    statusLabel: view.statusLabel,
    amountLabel: formatInvoiceAmount(invoice.total ?? invoice.amount_due ?? 0),
    href,
  };
}

export async function loadBillingDesk(input: LoadInput): Promise<BillingDesk> {
  const row = input.subscription;
  const presented = describePlanProduct(row?.product, input.usage.planLabel);
  const active = isSubscriptionRowActive(row);
  const ended = row?.status === "canceled" || row?.status === "incomplete_expired";
  const hasStripeSubscription = Boolean(row?.stripe_subscription_id);
  const complimentary = active && !hasStripeSubscription;
  const usageRows = includedUsageRows(input.usage.mnems);
  const onDemand =
    input.usage.mnems.onDemandUsed > 0
      ? {
          periodLabel: null as string | null,
          rows: [
            {
              type: "On-demand",
              mnems: `${input.usage.mnems.onDemandUsed.toLocaleString("en-US")} Mnems`,
            },
          ],
        }
      : null;

  const desk: BillingDesk = {
    planLabel: presented.label,
    planDescription: presented.description,
    priceLabel: priceCompact(
      presented.listMonthlyUsd == null ? null : Math.round(presented.listMonthlyUsd * 100),
      presented.listMonthlyUsd == null ? null : "month"
    ),
    priceWords: priceWords(
      presented.listMonthlyUsd == null ? null : Math.round(presented.listMonthlyUsd * 100),
      presented.listMonthlyUsd == null ? null : "month"
    ),
    renewSentence: ended
      ? "This plan is canceled."
      : active
        ? complimentary
          ? "Complimentary access. No card will be charged."
          : "Your subscription is active."
        : "No paid plan on this account.",
    periodLabel: null,
    active,
    ended,
    cancelScheduled: false,
    canCancel: false,
    canResume: false,
    accessUntilLabel: null,
    interval: presented.listMonthlyUsd == null ? null : "month",
    showYearlyOffer: false,
    hasPortal: Boolean(row?.stripe_customer_id),
    complimentary,
    usageRows,
    onDemand,
    invoices: [],
    payment: null,
    billingName: input.displayName.trim() || "Account",
    billingEmail: input.email,
    billingLines: [],
    estimateLines: [],
    estimateTotalLabel: null,
    nextBillingLabel: null,
  };

  desk.canCancel = canCancelPlan({
    active,
    ended,
    cancelScheduled: false,
    hasStripeSubscription,
    complimentary,
  });

  if (row?.current_period_end && active) {
    const end = Date.parse(row.current_period_end);
    if (Number.isFinite(end)) {
      desk.nextBillingLabel = formatBillingDate(Math.floor(end / 1000), "long");
      desk.accessUntilLabel = desk.nextBillingLabel;
      if (!complimentary && !ended) {
        desk.renewSentence = `Your subscription will auto renew on ${desk.nextBillingLabel}.`;
      }
    }
  }

  if (
    !isStripeConfigured() ||
    !row?.stripe_customer_id
  ) {
    if (presented.listMonthlyUsd && presented.listMonthlyUsd > 0 && active && !complimentary && !ended) {
      desk.estimateLines = [
        { label: presented.label, amountLabel: formatUsdFromCents(Math.round(presented.listMonthlyUsd * 100)) },
      ];
      desk.estimateTotalLabel = formatUsdFromCents(Math.round(presented.listMonthlyUsd * 100));
    }
    desk.showYearlyOffer =
      active &&
      !ended &&
      !complimentary &&
      desk.interval !== "year" &&
      desk.priceLabel.startsWith("$");
    return desk;
  }

  try {
    const stripe = getStripe();
    const customerId = row.stripe_customer_id;
    const subscriptionId = row.stripe_subscription_id;

    const [customerResult, invoiceResult, subscriptionResult] = await Promise.all([
      stripe.customers.retrieve(customerId, {
        expand: ["invoice_settings.default_payment_method"],
      }),
      stripe.invoices.list({ customer: customerId, limit: 12 }),
      subscriptionId
        ? stripe.subscriptions.retrieve(subscriptionId, {
            expand: ["default_payment_method"],
          })
        : Promise.resolve(null),
    ]);

    if (!customerResult.deleted) {
      const customer = customerResult;
      if (customer.name?.trim()) desk.billingName = customer.name.trim();
      if (customer.email?.trim()) desk.billingEmail = customer.email.trim();
      desk.billingLines = addressLines(customer.address);
      const fromCustomer = cardFromPaymentMethod(
        customer.invoice_settings?.default_payment_method as Stripe.PaymentMethod | string | null
      );
      if (fromCustomer) desk.payment = fromCustomer;
    }

    if (subscriptionResult) {
      const interval = subscriptionResult.items.data[0]?.price?.recurring?.interval;
      desk.interval = interval === "year" || interval === "month" ? interval : desk.interval;
      const unit = subscriptionResult.items.data[0]?.price?.unit_amount;
      const qty = subscriptionResult.items.data[0]?.quantity ?? 1;
      if (typeof unit === "number") {
        const cents = unit * (qty > 0 ? qty : 1);
        desk.priceLabel = priceCompact(cents, desk.interval);
        desk.priceWords = priceWords(cents, desk.interval);
        if (qty > 1 && desk.interval !== "year") {
          desk.priceLabel = `${formatUsdFromCents(unit)}/user/mo.`;
          desk.priceWords = `${formatUsdFromCents(cents)} per month`;
        }
      }
      const start = periodUnix(subscriptionResult, "start");
      const end = periodUnix(subscriptionResult, "end");
      if (start && end) {
        desk.periodLabel = formatBillingRange(start, end);
        if (desk.onDemand) desk.onDemand.periodLabel = desk.periodLabel;
      }
      if (end) {
        desk.nextBillingLabel = formatBillingDate(end, "long");
        desk.accessUntilLabel = desk.nextBillingLabel;
      }
      desk.cancelScheduled = Boolean(
        subscriptionResult.cancel_at_period_end ||
          (subscriptionResult.cancel_at && subscriptionResult.status !== "canceled")
      );
      const subCard = cardFromPaymentMethod(
        subscriptionResult.default_payment_method as Stripe.PaymentMethod | string | null
      );
      if (subCard) desk.payment = subCard;

      if (subscriptionResult.status !== "canceled" && subscriptionId) {
        const upcoming = await upcomingInvoice(stripe, customerId, subscriptionId);
        if (upcoming) {
          const estimate = estimateFromInvoice(upcoming, desk.planLabel);
          desk.estimateLines = estimate.lines;
          desk.estimateTotalLabel = estimate.totalLabel;
        }
      }
    }

    desk.invoices = invoiceResult.data.map((invoice) => mapInvoice(invoice, desk.planLabel, Date.now()));
  } catch (err) {
    console.warn("[billing] desk load failed", err);
  }

  desk.canCancel = canCancelPlan({
    active: desk.active,
    ended: desk.ended,
    cancelScheduled: desk.cancelScheduled,
    hasStripeSubscription,
    complimentary,
  });
  desk.canResume = desk.cancelScheduled && hasStripeSubscription && !desk.ended;
  desk.showYearlyOffer =
    desk.active &&
    !desk.ended &&
    !desk.cancelScheduled &&
    !desk.complimentary &&
    desk.interval !== "year" &&
    desk.priceLabel.startsWith("$");

  if (desk.cancelScheduled && desk.accessUntilLabel) {
    desk.renewSentence = `This plan ends on ${desk.accessUntilLabel}. It will not renew.`;
  } else if (desk.nextBillingLabel && desk.active && !desk.complimentary && !desk.ended) {
    desk.renewSentence = `Your subscription will auto renew on ${desk.nextBillingLabel}.`;
  }

  if (desk.estimateLines.length === 0 && desk.estimateTotalLabel == null && desk.priceLabel.startsWith("$")) {
    const amount = desk.priceWords.match(/\$[\d,]+\.\d{2}/)?.[0] ?? desk.priceLabel;
    desk.estimateLines = [{ label: desk.planLabel, amountLabel: amount }];
    desk.estimateTotalLabel = amount.startsWith("$") ? amount : null;
  }

  return desk;
}
