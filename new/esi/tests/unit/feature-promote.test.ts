import { describe, expect, it, vi } from "vitest";
import type { FeatureFlag } from "@/lib/db/feature-flags";
import {
  assertPublicRingAllowed,
  nextPromoteIsPublic,
  planFeaturePromote,
  planFeatureRollback,
} from "@/lib/features/promote";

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

const ownerGuards = { isReleaseOwner: true, tryesiEvidence: true };
const noOwnerGuards = { isReleaseOwner: false, tryesiEvidence: true };
const noTryesiGuards = { isReleaseOwner: true, tryesiEvidence: false };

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
      ownerGuards,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.default_ring).toBe("allowlist");
  });

  it("advances travel first even when ring is already beta", () => {
    const r = planFeaturePromote(
      flag({ travel_stage: "started", default_ring: "beta" }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.travel_stage).toBe("on_test");
  });

  it("blocks public without release owner", () => {
    const r = planFeaturePromote(
      flag({ travel_stage: "on_prod", default_ring: "beta" }),
      noOwnerGuards,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/release owners/i);
  });

  it("blocks public without tryesi Promote evidence", () => {
    const r = planFeaturePromote(
      flag({ travel_stage: "on_prod", default_ring: "beta" }),
      noTryesiGuards,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/tryesi\.com Promote stamp/i);
  });

  it("allows public with owner + tryesi evidence + on_prod travel", () => {
    const r = planFeaturePromote(
      flag({ travel_stage: "on_prod", default_ring: "beta", prod_at: "2026-08-01T00:00:00Z" }),
      ownerGuards,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.default_ring).toBe("public");
  });

  it("does not jump to public when travel is only on_beta", () => {
    const r = planFeaturePromote(
      flag({ travel_stage: "on_beta", default_ring: "beta" }),
      ownerGuards,
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.patch.travel_stage).toBe("rings_configured");
      expect(r.patch.default_ring).not.toBe("public");
    }
  });
});

describe("assertPublicRingAllowed", () => {
  it("blocks direct public ring update without owner", () => {
    const blocked = assertPublicRingAllowed(
      flag({ travel_stage: "on_prod", default_ring: "beta" }),
      "public",
      noOwnerGuards,
    );
    expect(blocked?.ok).toBe(false);
  });

  it("blocks public before on_prod travel", () => {
    const blocked = assertPublicRingAllowed(
      flag({ travel_stage: "on_test", default_ring: "beta" }),
      "public",
      ownerGuards,
    );
    expect(blocked?.ok).toBe(false);
    if (blocked && !blocked.ok) expect(blocked.error).toMatch(/on_prod/i);
  });

  it("allows when all guards pass", () => {
    const blocked = assertPublicRingAllowed(
      flag({ travel_stage: "on_prod", default_ring: "beta" }),
      "public",
      ownerGuards,
    );
    expect(blocked).toBeNull();
  });
});

describe("nextPromoteIsPublic", () => {
  it("is true only at on_prod + beta ring", () => {
    expect(
      nextPromoteIsPublic(flag({ travel_stage: "on_prod", default_ring: "beta" })),
    ).toBe(true);
    expect(
      nextPromoteIsPublic(flag({ travel_stage: "on_prod", default_ring: "allowlist" })),
    ).toBe(false);
    expect(
      nextPromoteIsPublic(flag({ travel_stage: "on_beta", default_ring: "beta" })),
    ).toBe(false);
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

describe("release owners + tryesi evidence helpers", () => {
  it("isFeatureReleaseOwner reads ESI_FEATURE_RELEASE_OWNERS", async () => {
    vi.resetModules();
    vi.doMock("@/config/env", () => ({
      env: {
        ESI_FEATURE_RELEASE_OWNERS: "owner@tryesi.com, other@tryesi.com",
        ESI_LAST_TRYESI_PROMOTE_AT: "",
      },
    }));
    const { isFeatureReleaseOwner, parseFeatureReleaseOwners } = await import(
      "@/lib/features/release-owners"
    );
    expect(parseFeatureReleaseOwners()).toEqual([
      "owner@tryesi.com",
      "other@tryesi.com",
    ]);
    expect(isFeatureReleaseOwner("owner@tryesi.com")).toBe(true);
    expect(isFeatureReleaseOwner("admin@tryesi.com")).toBe(false);
    vi.doUnmock("@/config/env");
    vi.resetModules();
  });

  it("getTryesiPromoteEvidence accepts env ISO stamp", async () => {
    vi.resetModules();
    vi.doMock("@/config/env", () => ({
      env: {
        ESI_FEATURE_RELEASE_OWNERS: "",
        ESI_LAST_TRYESI_PROMOTE_AT: "2026-08-10T12:00:00.000Z",
      },
    }));
    vi.doMock("@/lib/db/service-role", () => ({
      createSupabaseServiceRoleClient: () => null,
    }));
    const { getTryesiPromoteEvidence } = await import(
      "@/lib/features/tryesi-promote-evidence"
    );
    const r = await getTryesiPromoteEvidence();
    expect(r.ok).toBe(true);
    expect(r.source).toBe("env");
    vi.doUnmock("@/config/env");
    vi.doUnmock("@/lib/db/service-role");
    vi.resetModules();
  });

  it("getTryesiPromoteEvidence fails when no stamp", async () => {
    vi.resetModules();
    vi.doMock("@/config/env", () => ({
      env: {
        ESI_FEATURE_RELEASE_OWNERS: "",
        ESI_LAST_TRYESI_PROMOTE_AT: "",
      },
    }));
    vi.doMock("@/lib/db/service-role", () => ({
      createSupabaseServiceRoleClient: () => null,
    }));
    const { getTryesiPromoteEvidence } = await import(
      "@/lib/features/tryesi-promote-evidence"
    );
    const r = await getTryesiPromoteEvidence();
    expect(r.ok).toBe(false);
    expect(r.source).toBe("none");
    vi.doUnmock("@/config/env");
    vi.doUnmock("@/lib/db/service-role");
    vi.resetModules();
  });
});
