import { describe, expect, it } from "vitest";
import {
  canCancelPlan,
  discountLineLabel,
  estimateBreakdown,
  formatBillingDate,
  formatEstimatePeriod,
  formatInvoiceAmount,
  formatInvoiceDate,
  formatUsdFromCents,
  includedUsageRows,
  invoiceLooksOnDemand,
  invoiceStatusView,
  showUnpaidOnDemandBanner,
  priceCompact,
  priceWords,
} from "@/lib/billing/billing-desk";
import { mnemAllowanceForPlan } from "@/lib/billing/mnem-allowance";

describe("billing desk formatters", () => {
  it("formats signed dollar amounts from cents", () => {
    expect(formatUsdFromCents(2125)).toBe("$21.25");
    expect(formatUsdFromCents(-1000)).toBe("-$10.00");
    expect(formatUsdFromCents(0)).toBe("$0.00");
  });

  it("formats invoice dates in UTC", () => {
    expect(formatBillingDate(Date.UTC(2026, 8, 3) / 1000, "long")).toBe("September 3, 2026");
    expect(formatInvoiceDate(Date.UTC(2026, 8, 3) / 1000)).toBe("Sep 03, 2026");
    expect(formatInvoiceAmount(2125)).toBe("21.25 USD");
    expect(formatInvoiceAmount(0)).toBe("0.00 USD");
  });

  it("marks an open invoice past its due date as past due", () => {
    const now = Date.UTC(2026, 8, 8);
    const due = Date.UTC(2026, 8, 6) / 1000;
    expect(invoiceStatusView("open", due, now)).toEqual({
      status: "past_due",
      statusLabel: "Past due",
    });
    expect(invoiceStatusView("paid", due, now).statusLabel).toBe("Paid");
    expect(invoiceStatusView("uncollectible", null, now).statusLabel).toBe("Uncollectible");
  });

  it("formats the upcoming invoice window without an em dash", () => {
    const start = Date.UTC(2026, 9, 3) / 1000;
    const end = Date.UTC(2026, 10, 3) / 1000;
    expect(formatEstimatePeriod(start, end)).toBe("OCT 3-NOV 3, 2026");
    expect(formatEstimatePeriod(start, end)).not.toContain("\u2014");
  });

  it("names a real coupon and falls back when Stripe sends no name", () => {
    expect(discountLineLabel({ name: "Loyalty discount 50%", percentOff: 50 })).toBe(
      "Loyalty discount 50% (50% off)"
    );
    expect(discountLineLabel({ name: null, percentOff: null, amountOff: null })).toBe("Discount");
  });

  it("builds an upcoming estimate from Stripe lines and omits missing tax", () => {
    const withTax = estimateBreakdown({
      planLabel: "Pro",
      lines: [{ description: "Pro", amount: 2000 }],
      subtotal: 2000,
      discounts: [{ label: "Loyalty discount 50% (50% off)", amount: 1000 }],
      tax: 63,
      total: 1063,
    });
    expect(withTax.totalLabel).toBe("$10.63");
    expect(withTax.lines.map((line) => `${line.label} ${line.amountLabel}`)).toEqual([
      "Pro $20.00",
      "Subtotal $20.00",
      "Loyalty discount 50% (50% off) -$10.00",
      "Tax $0.63",
    ]);

    const plain = estimateBreakdown({
      planLabel: "Pro",
      lines: [{ description: null, amount: 2125 }],
      subtotal: 2125,
      discounts: [],
      tax: null,
      total: 2125,
    });
    expect(plain.lines.map((line) => line.label)).toEqual(["Pro", "Subtotal"]);
    expect(plain.totalLabel).toBe("$21.25");
  });

  it("words a subscription price from cents and interval", () => {
    expect(priceWords(2125, "month")).toBe("$21.25 per month");
    expect(priceWords(24000, "year")).toBe("$240.00 per year");
    expect(priceWords(null, null)).toBe("Included");
  });

  it("compacts a monthly price and leaves staff blank", () => {
    expect(priceCompact(2299, "month")).toBe("$22.99/mo.");
    expect(priceCompact(0, "month")).toBe("Free");
    expect(priceCompact(null, null)).toBe("");
  });

  it("only offers cancel on a live seat that is not already ending", () => {
    expect(
      canCancelPlan({
        active: true,
        ended: false,
        cancelScheduled: false,
        hasStripeSubscription: true,
        complimentary: false,
      })
    ).toBe(true);
    expect(
      canCancelPlan({
        active: true,
        ended: false,
        cancelScheduled: true,
        hasStripeSubscription: true,
        complimentary: false,
      })
    ).toBe(false);
    expect(
      canCancelPlan({
        active: false,
        ended: true,
        cancelScheduled: false,
        hasStripeSubscription: false,
        complimentary: false,
      })
    ).toBe(false);
  });

  it("builds an included usage table with a parent row and model rows", () => {
    const rows = includedUsageRows({
      echoUsed: 2000,
      orwdUsed: 100,
      echoIncluded: 2000,
      orwdIncluded: 200,
      unlimited: false,
    });
    expect(rows[0]).toMatchObject({
      item: "Esi models",
      depth: 0,
      mnems: "2,100 Mnems",
      usage: "95.5%",
    });
    expect(rows[1]).toMatchObject({ item: "Echo", mnems: "2,000", usage: "90.9%" });
    expect(rows[2]).toMatchObject({ item: "Orwrd", depth: 1, mnems: "100", usage: "4.5%" });
  });

  it("uses that plan's allowance, not Ultra, for a capped plan", () => {
    const rows = includedUsageRows({
      echoUsed: 900,
      orwdUsed: 0,
      echoIncluded: 8_000,
      orwdIncluded: 1_000,
      unlimited: false,
    });
    expect(rows.map((row) => row.usage)).toEqual(["10.0%", "10.0%", "0.0%"]);
  });

  it("counts staff against the Ultra included pool and caps the percent at 100.0", () => {
    const ultra = mnemAllowanceForPlan("pro_plus");
    expect(ultra.unlimited).toBe(false);
    expect(ultra.echoIncluded).toBe(25_000);
    expect(ultra.orwdIncluded).toBe(5_000);

    const rows = includedUsageRows({
      echoUsed: 184,
      orwdUsed: 0,
      echoIncluded: null,
      orwdIncluded: null,
      unlimited: true,
    });
    expect(rows.map((row) => row.usage)).toEqual(["0.6%", "0.6%", "0.0%"]);
    expect(rows[0].mnems).toBe("184 Mnems");
    expect(rows.map((row) => `${row.mnems} ${row.usage}`).join(" ")).not.toMatch(/recorded/i);

    const over = includedUsageRows({
      echoUsed: 40_000,
      orwdUsed: 0,
      echoIncluded: null,
      orwdIncluded: null,
      unlimited: true,
    });
    expect(over[0].usage).toBe("100.0%");
    expect(over[1].usage).toBe("100.0%");
    expect(over[2].usage).toBe("0.0%");
  });

  it("falls back to the Ultra pool when a plan has no numeric cap", () => {
    const rows = includedUsageRows({
      echoUsed: 15_000,
      orwdUsed: 0,
      echoIncluded: null,
      orwdIncluded: null,
      unlimited: false,
    });
    expect(rows[0].usage).toBe("50.0%");
    expect(rows[1].usage).toBe("50.0%");
  });

  it("hides the unpaid banner for an open Pro invoice with no on-demand use", () => {
    expect(
      invoiceLooksOnDemand({
        billingReason: "subscription_cycle",
        description: "1 \u00d7 Esi Pro",
      })
    ).toBe(false);
    expect(
      invoiceLooksOnDemand({
        billingReason: null,
        description: "1 \u00d7 Esi Pro",
      })
    ).toBe(false);
    expect(
      invoiceLooksOnDemand({
        metadataKind: "on_demand",
        description: "On-demand",
      })
    ).toBe(true);

    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 0,
        invoices: [{ status: "open", onDemand: false }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 0,
        invoices: [{ status: "open", onDemand: null }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 12,
        invoices: [{ status: "open", onDemand: false }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 12,
        invoices: [{ status: "open", onDemand: true }],
      })
    ).toBe(true);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 12,
        invoices: [{ status: "past_due", onDemand: null }],
      })
    ).toBe(true);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 12,
        invoices: [{ status: "uncollectible", onDemand: null }],
      })
    ).toBe(true);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 12,
        invoices: [{ status: "paid", onDemand: true }],
      })
    ).toBe(false);
  });

  it("keeps a staff Pro invoice quiet unless on-demand was used and is unpaid", () => {
    const proInvoice = invoiceLooksOnDemand({
      billingReason: "subscription_cycle",
      description: "1 × Esi Pro",
    });
    expect(proInvoice).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 0,
        invoices: [{ status: "open", onDemand: proInvoice }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 4,
        invoices: [{ status: "open", onDemand: false }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 4,
        invoices: [{ status: "open", onDemand: true }],
      })
    ).toBe(true);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 0,
        invoices: [{ status: "past_due", onDemand: true }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 4,
        invoices: [{ status: "paid", onDemand: true }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 4,
        invoices: [{ status: "past_due", onDemand: null }],
      })
    ).toBe(true);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 4,
        invoices: [{ status: "uncollectible", onDemand: null }],
      })
    ).toBe(true);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 0,
        invoices: [{ status: "open", onDemand: null }],
      })
    ).toBe(false);
    expect(
      showUnpaidOnDemandBanner({
        onDemandUsed: 4,
        invoices: [{ status: "void", onDemand: null }],
      })
    ).toBe(false);
  });

  it("shows 0.0% when nothing was used on a capped plan", () => {
    const rows = includedUsageRows({
      echoUsed: 0,
      orwdUsed: 0,
      echoIncluded: 2_000,
      orwdIncluded: 200,
      unlimited: false,
    });
    expect(rows.map((row) => row.usage)).toEqual(["0.0%", "0.0%", "0.0%"]);
  });
});
