import { describe, expect, test } from "vitest";
import {
  ONE_MONTH_FREE_NOTES_MARKER,
  requestHasOneMonthFreeOverride,
} from "@/lib/billing/grant-one-month-free";

describe("requestHasOneMonthFreeOverride", () => {
  test("true when column flag is set", () => {
    expect(
      requestHasOneMonthFreeOverride({
        one_month_free_override: true,
        admin_notes: null,
      }),
    ).toBe(true);
  });

  test("true when notes marker is present", () => {
    expect(
      requestHasOneMonthFreeOverride({
        one_month_free_override: false,
        admin_notes: `${ONE_MONTH_FREE_NOTES_MARKER} queued for Lucas`,
      }),
    ).toBe(true);
  });

  test("false when neither flag nor marker", () => {
    expect(
      requestHasOneMonthFreeOverride({
        one_month_free_override: false,
        admin_notes: "regular note",
      }),
    ).toBe(false);
  });
});
