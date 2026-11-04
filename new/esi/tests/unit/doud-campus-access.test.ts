import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/features/flags", () => ({
  isFeatureEnabled: vi.fn(),
}));

import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { isFeatureEnabled } from "@/lib/features/flags";

describe("doudCampusSurfaceOpen", () => {
  it("stays open when feature ring evaluation throws", async () => {
    vi.mocked(isFeatureEnabled).mockRejectedValueOnce(new Error("SUPABASE_SERVICE_ROLE_KEY required"));
    await expect(doudCampusSurfaceOpen()).resolves.toBe(true);
  });

  it("follows an explicit off ring", async () => {
    vi.mocked(isFeatureEnabled).mockResolvedValueOnce({
      allowed: false,
      reason: "disabled",
      flag: null,
    });
    await expect(doudCampusSurfaceOpen()).resolves.toBe(false);
  });
});
