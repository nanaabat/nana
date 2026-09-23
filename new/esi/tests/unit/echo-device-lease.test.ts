import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ECHO_DEVICE_LEASE_HEADER,
  ECHO_DEVICE_LEASE_PATH,
  ECHO_DEVICE_LEASE_TTL_MS,
  ECHO_SESSION_CONTRACT_VERSION,
} from "@/lib/echo/echo-session-contract";

const maybeSingle = vi.fn();
const insertMaybeSingle = vi.fn();
const updateEq = vi.fn();
const updateIs = vi.fn();
const getUserById = vi.fn();

function chainUpdate() {
  const chain = {
    eq: vi.fn(() => chain),
    is: vi.fn(() => {
      updateIs();
      return Promise.resolve({ error: null });
    }),
  };
  updateEq.mockImplementation(() => chain);
  return chain;
}

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: (table: string) => {
      if (table !== "echo_device_leases") {
        throw new Error(`unexpected table ${table}`);
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({ maybeSingle }),
          }),
        }),
        insert: () => ({
          select: () => ({ maybeSingle: insertMaybeSingle }),
        }),
        update: () => chainUpdate(),
      };
    },
    auth: { admin: { getUserById } },
  }),
}));

vi.mock("@/config/env", () => ({
  env: { NEXT_PUBLIC_APP_URL: "https://tryesi.com" },
}));

describe("Echo device lease", () => {
  beforeEach(() => {
    maybeSingle.mockReset();
    insertMaybeSingle.mockReset();
    updateEq.mockReset();
    updateIs.mockReset();
    getUserById.mockReset();
  });

  it("hashes the lease secret and never uses the raw token as the key", async () => {
    const { hashDeviceLeaseToken, mintDeviceLeaseToken } = await import(
      "@/lib/echo/device-lease"
    );
    const token = mintDeviceLeaseToken();
    const a = hashDeviceLeaseToken(token);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(a.includes(token)).toBe(false);
    expect(hashDeviceLeaseToken(token)).toBe(a);
    expect(token.length).toBeGreaterThan(20);
  });

  it("sanitizes device ids", async () => {
    const { sanitizeDeviceId } = await import("@/lib/echo/device-lease");
    expect(sanitizeDeviceId("AbC_12-ok.machine")).toBe("abc_12-ok.machine");
    expect(sanitizeDeviceId("short")).toBeNull();
    expect(sanitizeDeviceId("bad id!!")).toBeNull();
  });

  it("issues a lease after revoking the prior active row for that device", async () => {
    insertMaybeSingle.mockResolvedValue({
      data: { id: "lease-1", expires_at: new Date(Date.now() + 1000).toISOString() },
      error: null,
    });
    const { issueDeviceLease, hashDeviceLeaseToken } = await import("@/lib/echo/device-lease");
    const issued = await issueDeviceLease({
      userId: "11111111-1111-1111-1111-111111111111",
      email: "nana@tryesi.com",
      deviceId: "aabbccddeeff0011",
    });
    expect(issued?.lease_id).toBe("lease-1");
    expect(issued?.lease_token).toBeTruthy();
    expect(hashDeviceLeaseToken(issued!.lease_token)).toMatch(/^[a-f0-9]{64}$/);
    expect(updateIs).toHaveBeenCalled();
  });

  it("returns a user from a live lease and skips expired rows", async () => {
    const liveRow = {
      id: "lease-1",
      user_id: "user-1",
      user_email: "nana@tryesi.com",
      host_profile: "tryesi",
      device_id: "aabbccddeeff0011",
      expires_at: new Date(Date.now() + 60_000).toISOString(),
      revoked_at: null,
    };
    maybeSingle.mockResolvedValueOnce({ data: liveRow, error: null });
    maybeSingle.mockResolvedValueOnce({ data: liveRow, error: null });
    const { lookupDeviceLease, resolveUserFromDeviceLease } = await import(
      "@/lib/echo/device-lease"
    );
    const row = await lookupDeviceLease("lease-secret-value-ok");
    expect(row?.user_id).toBe("user-1");
    const user = await resolveUserFromDeviceLease("lease-secret-value-ok");
    expect(user?.id).toBe("user-1");
    expect(user?.email).toBe("nana@tryesi.com");

    maybeSingle.mockResolvedValueOnce({
      data: {
        id: "lease-1",
        user_id: "user-1",
        user_email: "nana@tryesi.com",
        host_profile: "tryesi",
        device_id: "aabbccddeeff0011",
        expires_at: new Date(Date.now() - 1000).toISOString(),
        revoked_at: null,
      },
      error: null,
    });
    await expect(lookupDeviceLease("lease-secret-value-ok")).resolves.toBeNull();
  });

  it("treats a missing table as unavailable so Connect can fall back to GoTrue", async () => {
    maybeSingle.mockResolvedValue({
      data: null,
      error: { message: 'relation "echo_device_leases" does not exist' },
    });
    const { lookupDeviceLease } = await import("@/lib/echo/device-lease");
    await expect(lookupDeviceLease("anything-long-enough")).resolves.toBeNull();
  });

  it("publishes lease contract constants", () => {
    expect(ECHO_SESSION_CONTRACT_VERSION).toBe("1.5.0");
    expect(ECHO_DEVICE_LEASE_HEADER).toBe("x-echo-device-lease");
    expect(ECHO_DEVICE_LEASE_PATH).toBe("/api/echo/device-lease");
    expect(ECHO_DEVICE_LEASE_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("reissues when a GoTrue ticket claims a different account than the permit", async () => {
    const { shouldReissueDeviceLease } = await import("@/lib/echo/device-lease");
    expect(
      shouldReissueDeviceLease({
        leaseUserId: "permit-aba",
        ticketUserId: "browser-turkson",
      }),
    ).toBe(true);
    expect(
      shouldReissueDeviceLease({
        leaseUserId: "same",
        ticketUserId: "same",
      }),
    ).toBe(false);
    expect(
      shouldReissueDeviceLease({
        leaseUserId: null,
        ticketUserId: "first-link",
      }),
    ).toBe(true);
    expect(
      shouldReissueDeviceLease({
        leaseUserId: "permit",
        ticketUserId: null,
      }),
    ).toBe(false);
  });
});
