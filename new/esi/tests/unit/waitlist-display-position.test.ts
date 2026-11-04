import { describe, expect, it } from "vitest";
import {
  WAITLIST_MARKETING_QUEUE_BASE,
  formatWaitlistDisplayPosition,
  waitlistDisplayPosition,
} from "@/lib/waitlist/display-position";

describe("waitlist display position", () => {
  it("counts down from the marketing base for each signup ordinal", () => {
    expect(waitlistDisplayPosition(1)).toBe(WAITLIST_MARKETING_QUEUE_BASE);
    expect(waitlistDisplayPosition(2)).toBe(WAITLIST_MARKETING_QUEUE_BASE - 1);
    expect(waitlistDisplayPosition(48213)).toBe(WAITLIST_MARKETING_QUEUE_BASE - 48212);
  });

  it("formats large queue numbers with grouping", () => {
    expect(formatWaitlistDisplayPosition(WAITLIST_MARKETING_QUEUE_BASE)).toBe("30,000,000,000");
  });
});
