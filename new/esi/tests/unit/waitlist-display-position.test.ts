import { describe, expect, it } from "vitest";
import {
  WAITLIST_DISPLAY_JITTER_MAX,
  WAITLIST_MARKETING_QUEUE_BASE,
  formatWaitlistDisplayPosition,
  waitlistDisplayPosition,
} from "@/lib/waitlist/display-position";

describe("waitlist display position", () => {
  it("descends from the marketing base by ordinal with stable email jitter", () => {
    const first = waitlistDisplayPosition({
      ordinal: 1,
      email: "first@example.com",
      tier: "pro",
    });
    const second = waitlistDisplayPosition({
      ordinal: 2,
      email: "second@example.com",
      tier: "pro",
    });
    expect(first).toBeGreaterThan(second);
    expect(first).toBeLessThanOrEqual(WAITLIST_MARKETING_QUEUE_BASE);
    expect(first).toBeGreaterThan(WAITLIST_MARKETING_QUEUE_BASE - WAITLIST_DISPLAY_JITTER_MAX);

    const again = waitlistDisplayPosition({
      ordinal: 1,
      email: "first@example.com",
      tier: "pro",
    });
    expect(again).toBe(first);
  });

  it("documents example values for 1st and 10th signup", () => {
    const first = waitlistDisplayPosition({
      ordinal: 1,
      email: "alpha@studio.com",
      tier: "pro",
    });
    const tenth = waitlistDisplayPosition({
      ordinal: 10,
      email: "alpha@studio.com",
      tier: "pro",
    });
    expect(first).toBe(29_999_994_010);
    expect(tenth).toBe(29_999_994_001);
    expect(formatWaitlistDisplayPosition(first)).toBe("29,999,994,010");
    expect(formatWaitlistDisplayPosition(tenth)).toBe("29,999,994,001");
  });

  it("lifts the public number after each 3 referrals", () => {
    const base = waitlistDisplayPosition({
      ordinal: 8,
      email: "alpha@studio.com",
      tier: "sneak-peek",
      referralCount: 2,
    });
    const moved = waitlistDisplayPosition({
      ordinal: 8,
      email: "alpha@studio.com",
      tier: "sneak-peek",
      referralCount: 3,
    });
    expect(moved).toBe(base + 10_000);
  });

  it("formats large queue numbers with grouping", () => {
    expect(formatWaitlistDisplayPosition(WAITLIST_MARKETING_QUEUE_BASE)).toBe("30,000,000,000");
  });
});
