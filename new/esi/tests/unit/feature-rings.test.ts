import { describe, expect, it } from "vitest";
import {
  describeAudience,
  passesGeo,
  passesRing,
} from "@/lib/features/evaluate";
import type { FeatureFlag } from "@/lib/db/feature-flags";

function flag(partial: Partial<FeatureFlag>): FeatureFlag {
  return {
    key: "models.echo_hosts",
    description: "test",
    enabled: true,
    default_ring: "staff",
    continents: [],
    countries: ["GH", "US", "GB"],
    travel_stage: "on_beta",
    started_at: "2026-07-01T00:00:00.000Z",
    test_at: null,
    beta_at: null,
    rings_at: null,
    prod_at: null,
    updated_at: "2026-07-01T00:00:00.000Z",
    ...partial,
  };
}

describe("feature ring evaluation", () => {
  it("lets staff pass staff ring", () => {
    expect(passesRing("staff", "a@esi.com", true, false, false)).toEqual({
      ok: true,
      reason: "staff",
    });
  });

  it("blocks non-staff on staff ring", () => {
    expect(passesRing("staff", "u@ex.com", false, true, false).ok).toBe(false);
  });

  it("blocks geo when country list set and IP unknown", () => {
    expect(passesGeo(flag({}), null).reason).toBe("geo_unknown");
  });

  it("lets staff / allowlist bypass geo (admin dogfood)", () => {
    expect(passesGeo(flag({}), null, { bypassGeo: true })).toEqual({
      ok: true,
      reason: "geo_bypass",
    });
  });

  it("allows matching country", () => {
    expect(passesGeo(flag({}), "GH").ok).toBe(true);
  });

  it("describes audience in plain language", () => {
    const text = describeAudience(flag({ default_ring: "staff" }));
    expect(text).toMatch(/Staff/);
    expect(text).toMatch(/skip the country filter/i);
  });
});
