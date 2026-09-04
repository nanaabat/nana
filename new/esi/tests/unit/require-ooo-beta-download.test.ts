import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: vi.fn(async () => null),
}));

vi.mock("@/lib/auth/require-admin", () => ({
  isEmailAdmin: vi.fn(async () => false),
}));

vi.mock("@/lib/billing/grant-temp-engineer-ooo", () => ({
  hasTempEngineerOooGrant: vi.fn(async () => false),
}));

vi.mock("@/lib/db/subscriptions", () => ({
  fetchUserSubscription: vi.fn(async () => ({
    status: "active",
    stripe_subscription_id: "sub_test",
    current_period_end: null,
    product: "beta",
  })),
}));

vi.mock("@/lib/ooo/entitlements", () => ({
  getEffectiveOOOEntitlements: vi.fn(async () => ({
    modules: ["OOO-COMMIT-1", "OOO-MVP1B"],
    bundle_hint: null,
    source: "env",
  })),
  isModuleEnabled: (ent: { modules: string[] }, id: string) => ent.modules.includes(id),
}));

vi.mock("@/lib/billing/require-subscription", async () => {
  const actual = await vi.importActual<typeof import("@/lib/billing/require-subscription")>(
    "@/lib/billing/require-subscription",
  );
  return {
    ...actual,
    shouldRequirePaidSubscription: () => true,
  };
});

import { requireOooBetaAccessForDownload } from "@/lib/billing/require-ooo-beta-download";

describe("requireOooBetaAccessForDownload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unsigned requests", async () => {
    const req = new Request("https://tryesi.com/api/ooo/setup?download=auto");
    const access = await requireOooBetaAccessForDownload(req, null, null);
    expect(access.ok).toBe(false);
    if (!access.ok) expect(access.response.status).toBe(401);
  });

  it("allows active subscriber without full OOO session", async () => {
    const req = new Request("https://tryesi.com/api/ooo/setup?download=auto");
    const access = await requireOooBetaAccessForDownload(req, "user-1", "a@b.com");
    expect(access.ok).toBe(true);
    if (access.ok) {
      expect(access.userId).toBe("user-1");
      expect(access.entitlements.modules).toContain("OOO-COMMIT-1");
    }
  });
});
