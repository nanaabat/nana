/**
 * Client-safe billing desk shapes and formatters.
 * Stripe reads live in load-billing-desk.ts.
 */

import { formatMnems, mnemAllowanceForPlan, mnemBarPercent } from "@/lib/billing/mnem-allowance";
import {
  getIndividualPlan,
  individualPlanFromStripeProduct,
} from "@/lib/pricing/individual-plans";
import { getTeamsPlan, teamsPlanFromStripeProduct } from "@/lib/pricing/teams-plans";

export type BillingInvoiceStatus =
  | "paid"
  | "open"
  | "past_due"
  | "uncollectible"
  | "void"
  | "draft";

export type BillingInvoiceView = {
  id: string;
  dateLabel: string;
  description: string;
  status: BillingInvoiceStatus;
  statusLabel: string;
  amountLabel: string;
  href: string | null;
  /** True for an on-demand charge, false for a base plan invoice, null if unknown. */
  onDemand: boolean | null;
};

export type BillingEstimateLine = {
  label: string;
  amountLabel: string;
};

export type UsageTableRow = {
  item: string;
  mnems: string;
  usage: string;
  depth: 0 | 1;
};

export type OnDemandUsage = {
  periodLabel: string | null;
  rows: { type: string; mnems: string }[];
};

export type BillingDesk = {
  planLabel: string;
  planDescription: string;
  priceLabel: string;
  priceWords: string;
  renewSentence: string;
  periodLabel: string | null;
  active: boolean;
  ended: boolean;
  cancelScheduled: boolean;
  canCancel: boolean;
  canResume: boolean;
  accessUntilLabel: string | null;
  interval: "month" | "year" | null;
  showYearlyOffer: boolean;
  hasPortal: boolean;
  complimentary: boolean;
  usageRows: UsageTableRow[];
  onDemand: OnDemandUsage | null;
  /** Red unpaid banner. Base-plan invoices do not set this. */
  showUnpaidOnDemand: boolean;
  invoices: BillingInvoiceView[];
  payment: { brand: string; last4: string; link: boolean } | null;
  billingName: string;
  billingEmail: string;
  billingLines: string[];
  estimateLines: BillingEstimateLine[];
  estimateTotalLabel: string | null;
  /** Upcoming invoice window, e.g. "OCT 3-NOV 3, 2026". Empty when Stripe has no preview. */
  estimatePeriodLabel: string | null;
  nextBillingLabel: string | null;
};

export function formatUsdFromCents(cents: number): string {
  const negative = cents < 0;
  const body = (Math.abs(cents) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return negative ? `-$${body}` : `$${body}`;
}

export function formatBillingDate(unixSeconds: number, style: "short" | "long" = "short"): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", {
    month: style === "long" ? "long" : "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Invoice table dates match "Sep 03, 2026". */
export function formatInvoiceDate(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  const month = date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${month} ${day}, ${date.getUTCFullYear()}`;
}

/** Invoice amounts match "21.25 USD". */
export function formatInvoiceAmount(cents: number): string {
  const negative = cents < 0;
  const body = (Math.abs(cents) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${negative ? "-" : ""}${body} USD`;
}

export function formatBillingRange(startUnix: number, endUnix: number): string {
  return `${formatBillingDate(startUnix)} - ${formatBillingDate(endUnix)}`;
}

/** Upcoming-invoice window on the cancel screen: "OCT 3-NOV 3, 2026". */
export function formatEstimatePeriod(startUnix: number, endUnix: number): string {
  const part = (unix: number) => {
    const date = new Date(unix * 1000);
    const month = date
      .toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })
      .replace(".", "")
      .toUpperCase();
    return { month, day: date.getUTCDate(), year: date.getUTCFullYear() };
  };
  const start = part(startUnix);
  const end = part(endUnix);
  if (start.year === end.year) {
    return `${start.month} ${start.day}-${end.month} ${end.day}, ${end.year}`;
  }
  return `${start.month} ${start.day}, ${start.year}-${end.month} ${end.day}, ${end.year}`;
}

export function discountLineLabel(input: {
  name?: string | null;
  percentOff?: number | null;
  amountOff?: number | null;
}): string {
  const name = input.name?.trim() || "";
  let off = "";
  if (typeof input.percentOff === "number" && input.percentOff > 0) {
    const pct = Number.isInteger(input.percentOff) ? String(input.percentOff) : String(input.percentOff);
    off = `${pct}% off`;
  } else if (typeof input.amountOff === "number" && input.amountOff > 0) {
    off = `${formatUsdFromCents(input.amountOff)} off`;
  }
  if (name && off) return `${name} (${off})`;
  if (name) return name;
  if (off) return off;
  return "Discount";
}

export function estimateBreakdown(source: {
  planLabel: string;
  lines: { description?: string | null; amount: number }[];
  subtotal: number | null;
  discounts: { label: string; amount: number }[];
  tax: number | null;
  total: number | null;
}): { lines: BillingEstimateLine[]; totalLabel: string | null } {
  const lines: BillingEstimateLine[] = [];
  const items = source.lines.filter((line) => line.amount > 0);
  const zeros = source.lines.filter((line) => line.amount === 0);
  const negatives = source.lines.filter((line) => line.amount < 0);
  for (const line of items.length > 0 ? items : zeros) {
    lines.push({
      label: line.description?.trim() || source.planLabel,
      amountLabel: formatUsdFromCents(line.amount),
    });
  }
  if (typeof source.subtotal === "number") {
    lines.push({ label: "Subtotal", amountLabel: formatUsdFromCents(source.subtotal) });
  }
  const named = source.discounts.filter((row) => row.amount);
  if (named.length > 0) {
    for (const row of named) {
      lines.push({
        label: row.label.trim() || "Discount",
        amountLabel: formatUsdFromCents(-Math.abs(row.amount)),
      });
    }
  } else {
    for (const line of negatives) {
      lines.push({
        label: line.description?.trim() || "Discount",
        amountLabel: formatUsdFromCents(line.amount),
      });
    }
  }
  if (typeof source.tax === "number" && source.tax !== 0) {
    lines.push({ label: "Tax", amountLabel: formatUsdFromCents(source.tax) });
  }
  return {
    lines,
    totalLabel: typeof source.total === "number" ? formatUsdFromCents(source.total) : null,
  };
}

const CARD_BRANDS: Record<string, string> = {
  amex: "American Express",
  diners: "Diners Club",
  discover: "Discover",
  jcb: "JCB",
  mastercard: "Mastercard",
  unionpay: "UnionPay",
  visa: "Visa",
};

export function cardBrandLabel(brand: string | null | undefined): string {
  const key = (brand ?? "").trim().toLowerCase();
  if (!key) return "Card";
  return CARD_BRANDS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

export function invoiceStatusView(
  status: string | null | undefined,
  dueDateUnix: number | null,
  nowMs: number
): { status: BillingInvoiceStatus; statusLabel: string } {
  if (status === "paid") return { status: "paid", statusLabel: "Paid" };
  if (status === "uncollectible") return { status: "uncollectible", statusLabel: "Uncollectible" };
  if (status === "void") return { status: "void", statusLabel: "Void" };
  if (status === "draft") return { status: "draft", statusLabel: "Draft" };
  if (status === "open" && dueDateUnix != null && dueDateUnix * 1000 < nowMs) {
    return { status: "past_due", statusLabel: "Past due" };
  }
  return { status: "open", statusLabel: "Open" };
}

const UNPAID_INVOICE_STATUSES = new Set(["open", "past_due", "uncollectible"]);

/**
 * Classify a Stripe invoice. Subscription billing reasons and base-plan lines
 * are not on-demand. Metadata or an on-demand description marks a real
 * on-demand charge. Anything else stays unknown.
 */
export function invoiceLooksOnDemand(input: {
  billingReason?: string | null;
  description?: string | null;
  metadataKind?: string | null;
}): boolean | null {
  const kind = (input.metadataKind ?? "").trim().toLowerCase();
  if (kind === "on_demand" || kind === "on-demand") return true;
  const text = (input.description ?? "").toLowerCase();
  if (text.includes("on-demand") || text.includes("on demand")) return true;
  const reason = (input.billingReason ?? "").trim().toLowerCase();
  if (reason.startsWith("subscription")) return false;
  if (/[×x]\s*(esi\s+)?(pro|plus|ultra|staff|beta)\b/.test(text)) return false;
  if (
    text &&
    /\b(pro|plus|ultra|staff|beta)\b/.test(text) &&
    /(\/\s?month|\/mo|subscription)/.test(text)
  ) {
    return false;
  }
  return null;
}

/**
 * Banner only for unpaid on-demand. A staff seat with an open Pro invoice and
 * no on-demand use stays quiet. If an unpaid invoice cannot be classified,
 * the banner shows only when on-demand usage is already above zero.
 */
export function showUnpaidOnDemandBanner(input: {
  onDemandUsed: number;
  invoices: { status: string; onDemand: boolean | null }[];
}): boolean {
  if (input.onDemandUsed <= 0) return false;
  const unpaid = input.invoices.filter((invoice) => UNPAID_INVOICE_STATUSES.has(invoice.status));
  if (unpaid.length === 0) return false;
  if (unpaid.some((invoice) => invoice.onDemand === true)) return true;
  if (unpaid.every((invoice) => invoice.onDemand === false)) return false;
  return true;
}

export function describePlanProduct(
  product: string | null | undefined,
  fallbackLabel: string
): { label: string; description: string; listMonthlyUsd: number | null } {
  const individualId = individualPlanFromStripeProduct(product);
  if (individualId) {
    const plan = getIndividualPlan(individualId);
    return {
      label: plan.label,
      description: plan.checkoutDescription,
      listMonthlyUsd: plan.monthlyUsd,
    };
  }
  const teamsId = teamsPlanFromStripeProduct(product);
  if (teamsId) {
    const plan = getTeamsPlan(teamsId);
    return {
      label: plan.label,
      description: plan.checkoutDescription,
      listMonthlyUsd: plan.monthlyUsd,
    };
  }
  if (fallbackLabel === "Paid beta") {
    const plan = getIndividualPlan("pro-beta");
    return {
      label: plan.label,
      description: plan.checkoutDescription,
      listMonthlyUsd: plan.monthlyUsd,
    };
  }
  if (fallbackLabel === "Free") {
    return {
      label: "Free",
      description: "Account, explore, and posts. Paid plans add GOS and models.",
      listMonthlyUsd: 0,
    };
  }
  if (fallbackLabel === "Staff") {
    return {
      label: "Staff",
      description: "Staff seat. Usage is still recorded.",
      listMonthlyUsd: null,
    };
  }
  return {
    label: fallbackLabel || "Plan",
    description: "Your current Esi plan.",
    listMonthlyUsd: null,
  };
}

/**
 * Monthly Mnem cap for the Usage column.
 * A plan with a positive numeric allowance uses that plan's included pool
 * (Echo + Orwrd). Staff stays unlimited in product terms. Staff, and any
 * other plan with no positive numeric cap, is counted against Ultra
 * (pro_plus) so the percent is still real. Ultra keeps usage and memory in
 * one Memory Engine Unit pool, so the denominator is Echo included plus
 * Orwrd included. Comments only: the table does not mention this fallback.
 */
export type MonthlyMnemCapInput = {
  echoIncluded: number | null;
  orwdIncluded: number | null;
  unlimited: boolean;
};

export function monthlyMnemCap(mnems: MonthlyMnemCapInput): number {
  const echo = mnems.echoIncluded;
  const orwd = mnems.orwdIncluded;
  const hasNumber = typeof echo === "number" || typeof orwd === "number";
  const planCap = !mnems.unlimited && hasNumber ? (echo ?? 0) + (orwd ?? 0) : null;
  if (planCap != null && planCap > 0) return planCap;
  const ultra = mnemAllowanceForPlan("pro_plus");
  return (ultra.echoIncluded ?? 0) + (ultra.orwdIncluded ?? 0);
}

/** One decimal, capped at 100.0%. Staff uses the Ultra pool via monthlyMnemCap. */
export function monthlyUsagePercent(mnems: MonthlyMnemCapInput, used: number): string {
  return `${mnemBarPercent(used, monthlyMnemCap(mnems)).toFixed(1)}%`;
}

export function includedUsageRows(mnems: {
  echoUsed: number;
  orwdUsed: number;
  echoIncluded: number | null;
  orwdIncluded: number | null;
  unlimited: boolean;
}): UsageTableRow[] {
  const totalUsed = mnems.echoUsed + mnems.orwdUsed;
  return [
    {
      item: "Esi models",
      mnems: `${formatMnems(totalUsed)} Mnems`,
      usage: monthlyUsagePercent(mnems, totalUsed),
      depth: 0,
    },
    {
      item: "Echo",
      mnems: formatMnems(mnems.echoUsed),
      usage: monthlyUsagePercent(mnems, mnems.echoUsed),
      depth: 1,
    },
    {
      item: "Orwrd",
      mnems: formatMnems(mnems.orwdUsed),
      usage: monthlyUsagePercent(mnems, mnems.orwdUsed),
      depth: 1,
    },
  ];
}

export function priceWords(cents: number | null, interval: "month" | "year" | null): string {
  if (cents == null) return "Included";
  if (cents === 0) return "Free";
  const amount = formatUsdFromCents(cents);
  if (interval === "year") return `${amount} per year`;
  return `${amount} per month`;
}

export function priceCompact(cents: number | null, interval: "month" | "year" | null): string {
  if (cents == null) return "";
  if (cents === 0) return "Free";
  const amount = formatUsdFromCents(cents);
  if (interval === "year") return `${amount}/yr.`;
  return `${amount}/mo.`;
}

export function canCancelPlan(input: {
  active: boolean;
  ended: boolean;
  cancelScheduled: boolean;
  hasStripeSubscription: boolean;
  complimentary: boolean;
}): boolean {
  if (!input.active || input.ended || input.cancelScheduled) return false;
  return input.hasStripeSubscription || input.complimentary;
}
