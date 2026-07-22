import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/billing/resolve-plan", () => ({
  resolvePlanForUser: vi.fn(),
}));

vi.mock("@/lib/billing/require-subscription", () => ({
  shouldRequirePaidSubscription: vi.fn(),
  isSubscriptionRowActive: vi.fn(
    (row: { status?: string } | null | undefined) =>
      Boolean(row && ["active", "trialing"].includes(String(row.status)))
  ),
}));

vi.mock("@/lib/db/subscriptions", () => ({
  fetchUserSubscription: vi.fn(),
}));

vi.mock("@/lib/auth/require-admin", () => ({
  isEmailAdmin: vi.fn(),
}));

describe("GOS access (public monthly, no invite)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("blocks users without an active monthly subscription when Stripe is required", async () => {
    const { shouldRequirePaidSubscription } = await import(
      "@/lib/billing/require-subscription"
    );
    const { fetchUserSubscription } = await import("@/lib/db/subscriptions");
    const { isEmailAdmin } = await import("@/lib/auth/require-admin");
    vi.mocked(isEmailAdmin).mockResolvedValue(false);
    vi.mocked(shouldRequirePaidSubscription).mockReturnValue(true);
    vi.mocked(fetchUserSubscription).mockResolvedValue(null);

    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    const result = await requireGosWriteAccess({
      userId: "u1",
      email: "a@b.com",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(402);
      expect(result.code).toBe("gos_paid_required");
      expect(result.error).toMatch(/No beta invite/i);
    }
  });

  it("allows active subscribers", async () => {
    const { shouldRequirePaidSubscription } = await import(
      "@/lib/billing/require-subscription"
    );
    const { fetchUserSubscription } = await import("@/lib/db/subscriptions");
    const { isEmailAdmin } = await import("@/lib/auth/require-admin");
    const { resolvePlanForUser } = await import("@/lib/billing/resolve-plan");
    vi.mocked(isEmailAdmin).mockResolvedValue(false);
    vi.mocked(shouldRequirePaidSubscription).mockReturnValue(true);
    vi.mocked(fetchUserSubscription).mockResolvedValue({
      user_id: "u1",
      status: "active",
      stripe_customer_id: "cus_x",
      stripe_subscription_id: "sub_x",
      current_period_end: null,
      invite_code_id: null,
      canceled_at: null,
      created_at: "",
      updated_at: "",
    } as never);
    vi.mocked(resolvePlanForUser).mockResolvedValue("beta");

    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    const result = await requireGosWriteAccess({
      userId: "u1",
      email: "a@b.com",
    });
    expect(result).toEqual({ ok: true, plan: "beta" });
  });

  it("allows staff without subscription", async () => {
    const { isEmailAdmin } = await import("@/lib/auth/require-admin");
    vi.mocked(isEmailAdmin).mockResolvedValue(true);
    const { requireGosWriteAccess } = await import("@/lib/gos/access");
    const result = await requireGosWriteAccess({
      userId: "u1",
      email: "admin@esi.com",
    });
    expect(result.ok).toBe(true);
  });
});
