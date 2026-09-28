import { describe, expect, it } from "vitest";
import {
  canCancelPlan,
  formatBillingDate,
  formatInvoiceAmount,
  formatInvoiceDate,
  formatUsdFromCents,
  includedUsageRows,
  invoiceStatusView,
  priceCompact,
} from "@/lib/billing/billing-desk";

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
    expect(rows[0]).toMatchObject({ item: "Esi models", depth: 0, usage: "95.5%" });
    expect(rows[1]).toMatchObject({ item: "Echo", usage: "100.0%" });
    expect(rows[2]).toMatchObject({ item: "Orwrd", depth: 1 });
  });
});
