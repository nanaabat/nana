import { beforeEach, describe, expect, it, vi } from "vitest";

const maybeSingle = vi.fn();
const upsert = vi.fn();
const delEq = vi.fn();

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle }),
      }),
      upsert,
      delete: () => ({ eq: delEq }),
    }),
  }),
}));

describe("desktop refresh reuse ledger", () => {
  beforeEach(() => {
    maybeSingle.mockReset();
    upsert.mockReset();
    delEq.mockReset();
  });

  it("hashes refresh tokens stably without storing the raw secret as the key", async () => {
    const { hashRefreshToken } = await import("@/lib/echo/desktop-refresh-reuse");
    const a = hashRefreshToken("rt-one");
    const b = hashRefreshToken("rt-one");
    const c = hashRefreshToken("rt-two");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(a.includes("rt-one")).toBe(false);
  });

  it("returns successor tokens for a predecessor hash that has not expired", async () => {
    maybeSingle.mockResolvedValue({
      data: {
        successor_access_token: "access-new",
        successor_refresh_token: "refresh-new",
        expires_at: new Date(Date.now() + 60_000).toISOString(),
      },
      error: null,
    });
    const { lookupDesktopRefreshReuse } = await import("@/lib/echo/desktop-refresh-reuse");
    const row = await lookupDesktopRefreshReuse("rt-old");
    expect(row).toEqual({ token: "access-new", refresh_token: "refresh-new" });
  });

  it("treats a missing table as a no-op so refresh still talks to GoTrue", async () => {
    maybeSingle.mockResolvedValue({
      data: null,
      error: { message: 'relation "echo_desktop_refresh_reuse" does not exist' },
    });
    const { lookupDesktopRefreshReuse } = await import("@/lib/echo/desktop-refresh-reuse");
    await expect(lookupDesktopRefreshReuse("rt-old")).resolves.toBeNull();
  });

  it("records predecessor -> successor for later reuse", async () => {
    upsert.mockResolvedValue({ error: null });
    const { recordDesktopRefreshReuse, hashRefreshToken } = await import(
      "@/lib/echo/desktop-refresh-reuse"
    );
    await recordDesktopRefreshReuse("rt-old", "access-new", "refresh-new");
    expect(upsert).toHaveBeenCalledTimes(1);
    const payload = upsert.mock.calls[0][0];
    expect(payload.token_hash).toBe(hashRefreshToken("rt-old"));
    expect(payload.successor_access_token).toBe("access-new");
    expect(payload.successor_refresh_token).toBe("refresh-new");
  });
});
