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
  fetchUserSubscriptionAdmin: vi.fn(async () => ({
    status: "active",
    stripe_subscription_id: "sub_test",
    current_period_end: null,
    product: "pro-beta",
  })),
}));

vi.mock("@/lib/ooo/entitlements", () => ({
  getEffectiveOOOEntitlements: vi.fn(async () => ({
    modules: ["OOO-COMMIT-1", "OOO-MVP1B"],
    bundle_hint: null,
    source: "env",
  })),
  getDeploymentCeilingModules: vi.fn(() => ({
    modules: ["OOO-COMMIT-1", "OOO-MVP1B"],
    ceiling_source: "default" as const,
  })),
  isModuleEnabled: (ent: { modules: string[] }, id: string) => ent.modules.includes(id),
}));

vi.mock("@/lib/echo/device-lease", () => ({
  readDeviceLeaseHeader: vi.fn(() => null),
  lookupDeviceLease: vi.fn(async () => null),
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

import { fetchUserSubscription, fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import { lookupDeviceLease, readDeviceLeaseHeader } from "@/lib/echo/device-lease";
import { requireOooBetaAccessForDownload } from "@/lib/billing/require-ooo-beta-download";

describe("requireOooBetaAccessForDownload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readDeviceLeaseHeader).mockReturnValue(null);
    vi.mocked(lookupDeviceLease).mockResolvedValue(null);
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

  it("with leaseGrace allows download when subscription lookup throws", async () => {
    vi.mocked(readDeviceLeaseHeader).mockReturnValue("lease-token-abcdefghijklmnopqrstuvwxyz");
    vi.mocked(lookupDeviceLease).mockResolvedValue({
      id: "lease-1",
      user_id: "user-1",
      user_email: "a@b.com",
      host_profile: "tryesi",
      device_id: "device-12345678",
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    vi.mocked(fetchUserSubscriptionAdmin).mockRejectedValueOnce(new Error("db timeout"));
    vi.mocked(fetchUserSubscription).mockRejectedValueOnce(new Error("db timeout"));

    const req = new Request("https://tryesi.com/api/rhino/download?version=8&format=zip", {
      headers: { "x-echo-device-lease": "lease-token-abcdefghijklmnopqrstuvwxyz" },
    });
    const access = await requireOooBetaAccessForDownload(req, "user-1", "a@b.com", {
      leaseGrace: true,
    });
    expect(access.ok).toBe(true);
    if (access.ok) {
      expect(access.leaseGrace).toBe(true);
      expect(access.userId).toBe("user-1");
    }
  });

  it("without leaseGrace still 503s when subscription lookup throws", async () => {
    vi.mocked(fetchUserSubscriptionAdmin).mockRejectedValueOnce(new Error("db timeout"));
    vi.mocked(fetchUserSubscription).mockRejectedValueOnce(new Error("db timeout"));
    const req = new Request("https://tryesi.com/api/ooo/setup?download=auto");
    const access = await requireOooBetaAccessForDownload(req, "user-1", "a@b.com");
    expect(access.ok).toBe(false);
    if (!access.ok) {
      expect(access.response.status).toBe(503);
      const body = await access.response.json();
      expect(body.code).toBe("session_unavailable");
    }
  });

  it("resolves user id from device lease when JWT user is missing", async () => {
    vi.mocked(readDeviceLeaseHeader).mockReturnValue("lease-token-abcdefghijklmnopqrstuvwxyz");
    vi.mocked(lookupDeviceLease).mockResolvedValue({
      id: "lease-1",
      user_id: "lease-user",
      user_email: "lease@b.com",
      host_profile: "tryesi",
      device_id: "device-12345678",
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });

    const req = new Request("https://tryesi.com/api/rhino/download?version=8&format=zip");
    const access = await requireOooBetaAccessForDownload(req, null, null, { leaseGrace: true });
    expect(access.ok).toBe(true);
    if (access.ok) expect(access.userId).toBe("lease-user");
  });
});
