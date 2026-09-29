import type Stripe from "stripe";
import {
  canCancelPlan,
  cardBrandLabel,
  describePlanProduct,
  discountLineLabel,
  estimateBreakdown,
  formatBillingDate,
  formatBillingRange,
  formatEstimatePeriod,
  formatInvoiceAmount,
  formatUsdFromCents,
  formatInvoiceDate,
  includedUsageRows,
  invoiceLooksOnDemand,
  invoiceStatusView,
  showUnpaidOnDemandBanner,
  priceCompact,
  priceWords,
  type BillingDesk,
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
): { brand: string; last4: string; link: boolean } | null {
  if (!pm || typeof pm === "string") return null;
  const type = pm.type as string;
  if (type === "link") return { brand: "Link", last4: "", link: true };
  if (type !== "card" || !pm.card?.last4) return null;
  const wallet = (pm.card as { wallet?: { type?: string } | null }).wallet?.type;
  return { brand: cardBrandLabel(pm.card.brand), last4: pm.card.last4, link: wallet === "link" };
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
    retrieveUpcoming?: (params: {
      customer: string;
      subscription: string;
      expand?: string[];
    }) => Promise<Stripe.Invoice>;
    createPreview?: (params: {
      customer: string;
      subscription: string;
      expand?: string[];
    }) => Promise<Stripe.Invoice>;
  };
  const params = {
    customer,
    subscription,
    expand: ["total_discount_amounts.discount"],
  };
  const plain = { customer, subscription };
  try {
    if (typeof invoices.createPreview === "function") {
      try {
        return await invoices.createPreview(params);
      } catch {
        return await invoices.createPreview(plain);
      }
    }
    if (typeof invoices.retrieveUpcoming === "function") {
      try {
        return await invoices.retrieveUpcoming(params);
      } catch {
        return await invoices.retrieveUpcoming(plain);
      }
    }
  } catch {
    return null;
  }
  return null;
}

function discountLabel(discount: Stripe.Discount | Stripe.DeletedDiscount | string): string {
  if (typeof discount === "string" || discount.deleted) return "Discount";
  const coupon = discount.coupon as {
    name?: string | null;
    percent_off?: number | null;
    amount_off?: number | null;
  } | null;
  if (!coupon) return "Discount";
  return discountLineLabel({
    name: coupon.name,
    percentOff: coupon.percent_off,
    amountOff: coupon.amount_off,
  });
}

function invoiceTaxCents(invoice: Stripe.Invoice): number | null {
  if (typeof invoice.tax === "number") return invoice.tax;
  if (!invoice.total_tax_amounts?.length) return null;
  return invoice.total_tax_amounts.reduce((sum, row) => sum + row.amount, 0);
}

function estimatePeriodUnix(invoice: Stripe.Invoice): { start: number; end: number } | null {
  const line = invoice.lines?.data?.[0];
  const start = line?.period?.start ?? invoice.period_start;
  const end = line?.period?.end ?? invoice.period_end;
  if (typeof start === "number" && typeof end === "number" && end > start) return { start, end };
  return null;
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
    onDemand: invoiceLooksOnDemand({
      billingReason: invoice.billing_reason,
      description,
      metadataKind: invoice.metadata?.esi_charge || invoice.metadata?.kind || null,
    }),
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
    showUnpaidOnDemand: false,
    invoices: [],
    payment: null,
    billingName: input.displayName.trim(),
    billingEmail: input.email.trim(),
    billingLines: [],
    estimateLines: [],
    estimateTotalLabel: null,
    estimatePeriodLabel: null,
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
    desk.showYearlyOffer =
      active &&
      !ended &&
      !complimentary &&
      desk.interval !== "year" &&
      desk.priceLabel.startsWith("$");
    desk.showUnpaidOnDemand = showUnpaidOnDemandBanner({
      onDemandUsed: input.usage.mnems.onDemandUsed,
      invoices: desk.invoices,
    });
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

      if (subscriptionResult.status !== "canceled" && subscriptionId && !desk.cancelScheduled) {
        const upcoming = await upcomingInvoice(stripe, customerId, subscriptionId);
        if (upcoming && typeof upcoming.total === "number") {
          const estimate = estimateBreakdown({
            planLabel: desk.planLabel,
            lines: (upcoming.lines?.data ?? []).map((line) => ({
              description: line.description,
              amount: line.amount ?? 0,
            })),
            subtotal: typeof upcoming.subtotal === "number" ? upcoming.subtotal : null,
            discounts: (upcoming.total_discount_amounts ?? [])
              .filter((row) => row.amount)
              .map((row) => ({ label: discountLabel(row.discount), amount: row.amount })),
            tax: invoiceTaxCents(upcoming),
            total: upcoming.total,
          });
          desk.estimateLines = estimate.lines;
          desk.estimateTotalLabel = estimate.totalLabel;
          const period = estimatePeriodUnix(upcoming);
          if (period) desk.estimatePeriodLabel = formatEstimatePeriod(period.start, period.end);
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

  if (complimentary) {
    desk.priceWords = "Included";
    desk.priceLabel = "";
    desk.estimateLines = [];
    desk.estimateTotalLabel = null;
    desk.estimatePeriodLabel = null;
  }

  desk.showUnpaidOnDemand = showUnpaidOnDemandBanner({
    onDemandUsed: input.usage.mnems.onDemandUsed,
    invoices: desk.invoices,
  });
  return desk;
}
