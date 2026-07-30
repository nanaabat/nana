import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/config/env", () => ({
  env: {
    ESI_BETA_SLOT_HOLD_MINUTES: "10",
  },
}));

vi.mock("@/lib/db/beta-intro-bookings", () => ({
  cancelIntroBooking: vi.fn(),
  createIntroBooking: vi.fn(),
  getIntroBookingById: vi.fn(),
  listBlockingIntroBookings: vi.fn(async () => []),
  promoteHoldToConfirmed: vi.fn(),
  releaseExpiredHolds: vi.fn(async () => 0),
  upsertIntroHold: vi.fn(),
}));

vi.mock("@/lib/scheduling/beta-intro-config", () => ({
  isBetaIntroSchedulerConfigured: () => true,
}));

vi.mock("@/lib/scheduling/beta-intro-slots", () => ({
  listAvailableIntroSlots: () => [],
}));

describe("slot-service hold TTL", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("uses ESI_BETA_SLOT_HOLD_MINUTES when valid", async () => {
    const { getSlotHoldTtlMs } = await import("@/lib/scheduling/slot-service");
    expect(getSlotHoldTtlMs()).toBe(10 * 60 * 1000);
  });
});
