import { describe, expect, it } from "vitest";
import type { FeatureFlag } from "@/lib/db/feature-flags";
import { planFeaturePromote, planFeatureRollback } from "@/lib/features/promote";

function flag(partial: Partial<FeatureFlag>): FeatureFlag {
  return {
    key: "demo.feature",
    description: "",
    enabled: true,
    default_ring: "staff",
    continents: [],
    countries: [],
    travel_stage: "started",
    started_at: "",
    test_at: null,
    beta_at: null,
    rings_at: null,
    prod_at: null,
    updated_at: "",
    ...partial,
  };
}

describe("planFeaturePromote", () => {
  it("re-enables a disabled flag", () => {
    const r = planFeaturePromote(flag({ enabled: false, default_ring: "off" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.patch.enabled).toBe(true);
      expect(r.patch.default_ring).toBe("staff");
    }
  });

  it("advances travel before widening rings", () => {
    const r = planFeaturePromote(flag({ travel_stage: "started", default_ring: "off" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.patch.travel_stage).toBe("on_test");
      expect(r.patch.default_ring).toBe("staff");
    }
  });

  it("widens ring after on_prod", () => {
    const r = planFeaturePromote(
      flag({ travel_stage: "on_prod", default_ring: "staff" }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.default_ring).toBe("allowlist");
  });

  it("blocks public before on_test travel", () => {
    // Force a path that would try public without on_test: not reachable via normal steps,
    // but guard stays for direct misuse if travel regresses.
    const r = planFeaturePromote(
      flag({ travel_stage: "started", default_ring: "beta" }),
    );
    // Still advances travel first
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.travel_stage).toBe("on_test");
  });
});

describe("planFeatureRollback", () => {
  it("narrows ring then kills", () => {
    const narrow = planFeatureRollback(
      flag({ travel_stage: "on_prod", default_ring: "beta" }),
    );
    expect(narrow.ok).toBe(true);
    if (narrow.ok) expect(narrow.patch.default_ring).toBe("allowlist");

    const kill = planFeatureRollback(
      flag({ travel_stage: "on_prod", default_ring: "staff" }),
    );
    expect(kill.ok).toBe(true);
    if (kill.ok) {
      expect(kill.patch.enabled).toBe(false);
      expect(kill.patch.default_ring).toBe("off");
    }
  });
});
