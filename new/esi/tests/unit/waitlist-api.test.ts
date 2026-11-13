import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  insertWaitlistSignup: vi.fn(),
  countWaitlistReferrals: vi.fn(),
  listWaitlistSignups: vi.fn(),
  deleteWaitlistSignup: vi.fn(),
  rateLimit: vi.fn(),
  requireAdminCapability: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock("@/lib/db/waitlist", () => ({
  insertWaitlistSignup: mocks.insertWaitlistSignup,
  countWaitlistReferrals: mocks.countWaitlistReferrals,
  listWaitlistSignups: mocks.listWaitlistSignups,
  deleteWaitlistSignup: mocks.deleteWaitlistSignup,
}));
vi.mock("@/lib/api/public-intake-rate-limit", () => ({
  assertPublicIntakeRateLimit: mocks.rateLimit,
}));
vi.mock("@/lib/email/resend", () => ({
  isResendConfigured: () => false,
}));
vi.mock("@/lib/email/send-waitlist-notify", () => ({
  sendWaitlistNotify: vi.fn(),
}));
vi.mock("@/lib/auth/require-capability", () => ({
  requireAdminCapability: mocks.requireAdminCapability,
}));

import { waitlistDisplayPosition } from "@/lib/waitlist/display-position";
import { POST } from "@/app/api/waitlist/route";
import {
  DELETE as ADMIN_DELETE,
  GET as ADMIN_GET,
} from "@/app/api/admin/waitlist/route";

function request(body: unknown): Request {
  return new Request("https://tryesi.com/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("pricing waitlist API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.insertWaitlistSignup.mockResolvedValue({
      ok: true,
      join: { ordinal: 3, referralCode: "k3m9n2pq", alreadyRegistered: false },
    });
    mocks.countWaitlistReferrals.mockResolvedValue(0);
    mocks.listWaitlistSignups.mockResolvedValue({ signups: [], total: 0 });
    mocks.deleteWaitlistSignup.mockResolvedValue({ ok: true });
    mocks.rateLimit.mockReturnValue(true);
    mocks.requireAdminCapability.mockResolvedValue({
      ok: true,
      admin: { email: "admin@example.com" },
      capabilities: ["admin_console"],
    });
  });

  it("accepts Pro Plus and Core Plus waitlist signups", async () => {
    const plus = await POST(request({ tier: "pro-plus", email: "plus@example.com" }));
    expect(plus.status).toBe(200);
    expect(mocks.insertWaitlistSignup).toHaveBeenCalledWith({
      email: "plus@example.com",
      tier: "pro-plus",
      userId: undefined,
      referredBy: null,
    });

    const corePlus = await POST(request({ tier: "core-plus", email: "core@example.com" }));
    expect(corePlus.status).toBe(200);
    expect(mocks.insertWaitlistSignup).toHaveBeenCalledWith({
      email: "core@example.com",
      tier: "teams-premium",
      userId: undefined,
      referredBy: null,
    });
  });

  it("accepts marketing Sneak Peek waitlist signups", async () => {
    const response = await POST(request({ tier: "sneak-peek", email: "peek@example.com" }));

    expect(response.status).toBe(200);
    expect(mocks.insertWaitlistSignup).toHaveBeenCalledWith({
      email: "peek@example.com",
      tier: "sneak-peek",
      userId: undefined,
      referredBy: null,
    });
  });

  it("accepts Beta Individual waitlist signups", async () => {
    const response = await POST(request({ tier: "pro-beta", email: "person@example.com" }));

    expect(response.status).toBe(200);
    const display_number = waitlistDisplayPosition({
      ordinal: 3,
      email: "person@example.com",
      tier: "pro-beta",
    });
    expect(await response.json()).toEqual({
      ok: true,
      display_number,
      position: display_number,
      referral_code: "k3m9n2pq",
      referral_count: 0,
      share_url: "https://tryesi.com/waitlist?ref=k3m9n2pq",
    });
    expect(mocks.insertWaitlistSignup).toHaveBeenCalledWith({
      email: "person@example.com",
      tier: "pro-beta",
      userId: undefined,
      referredBy: null,
    });
  });

  it("rejects non-object and invalid email input", async () => {
    const nonObject = await POST(request(null));
    expect(nonObject.status).toBe(400);
    expect((await nonObject.json()).code).toBe("invalid_tier");

    const response = await POST(
      request({ tier: "teams-standard", email: "not-an-email" })
    );
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("invalid_email");
    expect(mocks.insertWaitlistSignup).not.toHaveBeenCalled();
  });

  it("normalizes email and returns duplicate signups as success", async () => {
    mocks.insertWaitlistSignup.mockResolvedValue({
      ok: true,
      join: { ordinal: 8, referralCode: "k3m9n2pq", alreadyRegistered: true },
    });

    const response = await POST(
      request({ tier: "teams-premium", email: "  PERSON@Example.COM ", ref: " FriendCode " })
    );

    expect(response.status).toBe(200);
    const display_number = waitlistDisplayPosition({
      ordinal: 8,
      email: "person@example.com",
      tier: "teams-premium",
    });
    expect(await response.json()).toEqual({
      ok: true,
      display_number,
      position: display_number,
      referral_code: "k3m9n2pq",
      referral_count: 0,
      share_url: "https://tryesi.com/waitlist?ref=k3m9n2pq",
      already_registered: true,
    });
    expect(mocks.insertWaitlistSignup).toHaveBeenCalledWith({
      email: "person@example.com",
      tier: "teams-premium",
      userId: undefined,
      referredBy: "friendcode",
    });
  });

  it("rate limits intake before writing", async () => {
    mocks.rateLimit.mockReturnValue(false);

    const response = await POST(request({ tier: "teams-standard", email: "team@example.com" }));

    expect(response.status).toBe(429);
    expect((await response.json()).code).toBe("rate_limited");
    expect(mocks.insertWaitlistSignup).not.toHaveBeenCalled();
  });

  it("reports database failures without throwing", async () => {
    mocks.insertWaitlistSignup.mockResolvedValue({ ok: false, reason: "db_error" });

    const response = await POST(
      request({ tier: "enterprise-custom", email: "person@example.com" })
    );

    expect(response.status).toBe(502);
    expect((await response.json()).code).toBe("db_error");
  });
});

describe("admin pricing waitlist API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listWaitlistSignups.mockResolvedValue({ signups: [], total: 0 });
    mocks.deleteWaitlistSignup.mockResolvedValue({ ok: true });
    mocks.requireAdminCapability.mockResolvedValue({
      ok: true,
      admin: { email: "admin@example.com" },
      capabilities: ["admin_console"],
    });
  });

  it("lists signups behind the admin capability gate", async () => {
    const signups = [
      {
        id: "6f5859f6-1f10-4a34-a12e-dbd077da7608",
        email: "person@example.com",
        tier: "pro",
        user_id: null,
        created_at: "2026-07-17T12:00:00.000Z",
        referral_code: "k3m9n2pq",
        referred_by: null,
        queue_ordinal: 1,
        referral_count: 0,
      },
    ];
    mocks.listWaitlistSignups.mockResolvedValue({ signups, total: 1 });

    const response = await ADMIN_GET(new Request("https://tryesi.com/api/admin/waitlist"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, signups, count: 1, total: 1 });
    expect(mocks.requireAdminCapability).toHaveBeenCalledWith(
      expect.any(Request),
      "admin_console",
    );
  });

  it("validates ids before deleting", async () => {
    const response = await ADMIN_DELETE(request({ id: "manual-test" }));

    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("invalid_id");
    expect(mocks.deleteWaitlistSignup).not.toHaveBeenCalled();
  });
});
