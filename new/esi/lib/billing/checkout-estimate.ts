import { BETA_PRICE_USD } from "@/types/billing";
import { yearlyTotalFromMonthly, type BillingCycle } from "@/lib/pricing/tiers";

/** US cards estimate only; Stripe calculates the final charge. */
export const STRIPE_FEE_RATE = 0.029;
export const STRIPE_FEE_FIXED_USD = 0.3;

export type TaxJurisdiction = {
  country: string;
  region: string;
  rate: number;
  label: string;
};

/** Simplified sales-tax / VAT estimates by jurisdiction (not tax advice). */
const US_STATE_RATES: Record<string, { rate: number; label: string }> = {
  AL: { rate: 0.04, label: "Alabama" },
  AK: { rate: 0, label: "Alaska" },
  AZ: { rate: 0.056, label: "Arizona" },
  AR: { rate: 0.065, label: "Arkansas" },
  CA: { rate: 0.0725, label: "California" },
  CO: { rate: 0.029, label: "Colorado" },
  CT: { rate: 0.0635, label: "Connecticut" },
  DC: { rate: 0.06, label: "District of Columbia" },
  FL: { rate: 0.06, label: "Florida" },
  GA: { rate: 0.04, label: "Georgia" },
  HI: { rate: 0.04, label: "Hawaii" },
  IL: { rate: 0.0625, label: "Illinois" },
  IN: { rate: 0.07, label: "Indiana" },
  IA: { rate: 0.06, label: "Iowa" },
  KS: { rate: 0.065, label: "Kansas" },
  KY: { rate: 0.06, label: "Kentucky" },
  LA: { rate: 0.0445, label: "Louisiana" },
  ME: { rate: 0.055, label: "Maine" },
  MD: { rate: 0.06, label: "Maryland" },
  MA: { rate: 0.0625, label: "Massachusetts" },
  MI: { rate: 0.06, label: "Michigan" },
  MN: { rate: 0.06875, label: "Minnesota" },
  MO: { rate: 0.04225, label: "Missouri" },
  NE: { rate: 0.055, label: "Nebraska" },
  NV: { rate: 0.0685, label: "Nevada" },
  NJ: { rate: 0.06625, label: "New Jersey" },
  NY: { rate: 0.04, label: "New York" },
  NC: { rate: 0.0475, label: "North Carolina" },
  OH: { rate: 0.0575, label: "Ohio" },
  OR: { rate: 0, label: "Oregon" },
  PA: { rate: 0.06, label: "Pennsylvania" },
  RI: { rate: 0.07, label: "Rhode Island" },
  SC: { rate: 0.06, label: "South Carolina" },
  TN: { rate: 0.07, label: "Tennessee" },
  TX: { rate: 0.0625, label: "Texas" },
  UT: { rate: 0.061, label: "Utah" },
  VA: { rate: 0.053, label: "Virginia" },
  WA: { rate: 0.065, label: "Washington" },
  WI: { rate: 0.05, label: "Wisconsin" },
};

const COUNTRY_RATES: Record<string, { rate: number; label: string }> = {
  US: { rate: 0.06, label: "United States (est.)" },
  CA: { rate: 0.05, label: "Canada (GST est.)" },
  GB: { rate: 0.2, label: "United Kingdom (VAT est.)" },
  DE: { rate: 0.19, label: "Germany (VAT est.)" },
  FR: { rate: 0.2, label: "France (VAT est.)" },
  AU: { rate: 0.1, label: "Australia (GST est.)" },
  JP: { rate: 0.1, label: "Japan (consumption tax est.)" },
};

const DEFAULT_US_UNKNOWN_STATE_RATE = 0.06;

function roundUsd(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Gross up the price so that, after Stripe deducts its processing fee
 * (rate * charge + fixed) from the full charge, we still net the base amount.
 * Solving net = charge - (rate*charge + fixed) = subtotal gives:
 *   charge = (subtotal + fixed) / (1 - rate)
 */
export function grossUpForStripeFee(subtotalUsd: number): {
  chargeableUsd: number;
  processingFeeUsd: number;
} {
  if (subtotalUsd <= 0) return { chargeableUsd: 0, processingFeeUsd: 0 };
  const chargeableUsd = roundUsd((subtotalUsd + STRIPE_FEE_FIXED_USD) / (1 - STRIPE_FEE_RATE));
  const processingFeeUsd = roundUsd(chargeableUsd - subtotalUsd);
  return { chargeableUsd, processingFeeUsd };
}

export function subtotalForCycle(cycle: BillingCycle, monthlyUsd = BETA_PRICE_USD): number {
  return cycle === "yearly" ? yearlyTotalFromMonthly(monthlyUsd) : monthlyUsd;
}

/** Parse a configured buffer percent (e.g. "5") into a safe number (0-50). */
export function resolveBufferPercent(raw?: string | null): number {
  const pct = Number.parseFloat((raw ?? "").trim());
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return Math.min(pct, 50);
}

/**
 * Adds an optional revenue margin ("service fee", NOT tax) on top of the base
 * price. Returns the extra amount and the new subtotal to charge.
 */
export function applyPriceBuffer(
  subtotalUsd: number,
  bufferPercent: number
): { bufferUsd: number; bufferedSubtotalUsd: number } {
  const pct = resolveBufferPercent(String(bufferPercent));
  if (pct <= 0 || subtotalUsd <= 0) {
    return { bufferUsd: 0, bufferedSubtotalUsd: roundUsd(subtotalUsd) };
  }
  const bufferUsd = roundUsd(subtotalUsd * (pct / 100));
  return { bufferUsd, bufferedSubtotalUsd: roundUsd(subtotalUsd + bufferUsd) };
}

export function resolveTaxJurisdiction(country?: string, region?: string): TaxJurisdiction {
  const cc = (country?.trim().toUpperCase() || "US").slice(0, 2);
  const st = region?.trim().toUpperCase().slice(0, 2) ?? "";

  if (cc === "US") {
    const state = US_STATE_RATES[st];
    if (state) {
      return { country: "US", region: st, rate: state.rate, label: state.label };
    }
    return {
      country: "US",
      region: st || "",
      rate: DEFAULT_US_UNKNOWN_STATE_RATE,
      label: st ? `United States (${st})` : "United States (est.)",
    };
  }

  const countryRate = COUNTRY_RATES[cc];
  if (countryRate) {
    return { country: cc, region: "", rate: countryRate.rate, label: countryRate.label };
  }

  return { country: cc, region: "", rate: 0, label: cc };
}

export type CheckoutEstimate = {
  subtotalUsd: number;
  /** Optional revenue margin (service fee), not tax. */
  bufferUsd: number;
  bufferPercent: number;
  stripeFeeUsd: number;
  taxUsd: number;
  taxRatePercent: number;
  taxLabel: string;
  jurisdiction: TaxJurisdiction;
  /** Pre-tax amount sent to Stripe (base + buffer + processing gross-up). */
  chargeableUsd: number;
  totalUsd: number;
  periodLabel: string;
};

export function estimateCheckout(params: {
  billingCycle: BillingCycle;
  country?: string;
  region?: string;
  complimentary?: boolean;
  monthlyUsd?: number;
  bufferPercent?: number;
  /**
   * When true, chargeable equals list price (no service fee, no Stripe gross-up).
   * Used for Individual Pro / Pro Beta / Pro+ / Plus.
   */
  flat?: boolean;
}): CheckoutEstimate {
  const subtotalUsd = subtotalForCycle(params.billingCycle, params.monthlyUsd);
  const periodLabel = params.billingCycle === "yearly" ? "per year" : "per month";
  const jurisdiction = resolveTaxJurisdiction(params.country, params.region);

  if (params.complimentary) {
    return {
      subtotalUsd: 0,
      bufferUsd: 0,
      bufferPercent: 0,
      stripeFeeUsd: 0,
      taxUsd: 0,
      taxRatePercent: 0,
      taxLabel: "",
      jurisdiction,
      chargeableUsd: 0,
      totalUsd: 0,
      periodLabel,
    };
  }

  if (params.flat) {
    const chargeableUsd = roundUsd(subtotalUsd);
    return {
      subtotalUsd,
      bufferUsd: 0,
      bufferPercent: 0,
      stripeFeeUsd: 0,
      taxUsd: 0,
      taxRatePercent: 0,
      taxLabel: "",
      jurisdiction,
      chargeableUsd,
      totalUsd: chargeableUsd,
      periodLabel,
    };
  }

  const bufferPercent = resolveBufferPercent(
    params.bufferPercent != null ? String(params.bufferPercent) : undefined
  );
  const { bufferUsd, bufferedSubtotalUsd } = applyPriceBuffer(subtotalUsd, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
  const totalUsd = chargeableUsd;

  return {
    subtotalUsd,
    bufferUsd,
    bufferPercent,
    stripeFeeUsd: processingFeeUsd,
    taxUsd: 0,
    taxRatePercent: 0,
    taxLabel: "",
    jurisdiction,
    chargeableUsd,
    totalUsd,
    periodLabel,
  };
}

export const US_STATE_OPTIONS = Object.entries(US_STATE_RATES)
  .map(([code, { label }]) => ({ code, label }))
  .sort((a, b) => a.label.localeCompare(b.label));

export const COUNTRY_OPTIONS = [
  { code: "US", label: "United States" },
  { code: "CA", label: "Canada" },
  { code: "GB", label: "United Kingdom" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "AU", label: "Australia" },
  { code: "JP", label: "Japan" },
];
