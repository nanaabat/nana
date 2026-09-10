import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  after: vi.fn(), send: vi.fn(), verify: vi.fn(), configured: vi.fn(),
  profile: vi.fn(), ensure: vi.fn(), legal: vi.fn(), rate: vi.fn(),
}));
vi.mock("next/server", async importOriginal => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: mocks.after };
});
vi.mock("@/lib/auth/vault-email-code", () => ({
  vaultEmailCodeConfigured: mocks.configured, deliverVaultEmailCode: mocks.send, verifyVaultEmailCode: mocks.verify,
}));
vi.mock("@/lib/db/profiles", () => ({ getProfileByUserId: mocks.profile, ensureProfileForUser: mocks.ensure }));
vi.mock("@/lib/db/legal-acceptances", () => ({
  recordLegalAcceptance: mocks.legal, clientIpFromRequest: () => "test-ip", clientUserAgentFromRequest: () => "test-agent",
}));
vi.mock("@/lib/legal/legal-docs", () => ({
  TERMS_OF_SERVICE: { slug: "terms", version: "1" }, PRIVACY_POLICY: { slug: "privacy", version: "1" },
}));
vi.mock("@/lib/api/public-intake-rate-limit", () => ({ assertPublicIntakeRateLimit: mocks.rate }));
import { POST } from "@/app/api/auth/vault-code/route";
const origin = "https://vault.tryesi.com";
function request(body: object, from = origin) {
  return new Request(origin + "/api/auth/vault-code", {
    method: "POST", headers: { origin: from, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rate.mockReturnValue(true);
  mocks.configured.mockReturnValue(true);
  mocks.profile.mockResolvedValue({ user_id: "u1" });
  mocks.ensure.mockResolvedValue({ user_id: "u1" });
  mocks.legal.mockResolvedValue({ ok: true });
  mocks.verify.mockResolvedValue({
    accessToken: "session-token", refreshToken: "refresh-token", expiresIn: 3600, expiresAt: 2000000000,
    tokenType: "bearer", user: { id: "u1", email: "user@example.com" },
  });
});
describe("Vault code API", () => {
  it("rejects cross-origin login submissions", async () => {
    expect((await POST(request({ action: "send", intent: "login", email: "user@example.com" }, "https://evil.example"))).status).toBe(403);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("queues delivery without exposing account existence or setting a session", async () => {
    const res = await POST(request({ action: "send", intent: "login", email: "user@example.com" }));
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(mocks.after).toHaveBeenCalledOnce();
  });
  it("requires signup consent before sending", async () => {
    const res = await POST(request({ action: "send", intent: "signup", email: "user@example.com" }));
    expect(res.status).toBe(400);
    expect(mocks.after).not.toHaveBeenCalled();
  });
  it("enforces rate limits before verification", async () => {
    mocks.rate.mockReturnValue(false);
    const res = await POST(request({ action: "verify", intent: "login", email: "user@example.com", code: "123456" }));
    expect(res.status).toBe(429);
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("invalid codes do not set cookies", async () => {
    mocks.verify.mockResolvedValue(null);
    const res = await POST(request({ action: "verify", intent: "login", email: "user@example.com", code: "123456" }));
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
  it("sets HttpOnly session cookies in the caller app and keeps the vault destination", async () => {
    const res = await POST(request({ action: "verify", intent: "login", email: "user@example.com", code: "123456", next: "/projects/a?tab=verse" }));
    expect(await res.json()).toEqual({ ok: true, next: "/projects/a?tab=verse" });
    const cookies = res.headers.getSetCookie();
    expect(cookies.some(c => c.includes("HttpOnly") && c.includes("Domain=.tryesi.com") && !c.includes("Max-Age=0"))).toBe(true);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("location")).toBeNull();
  });
  it("does not create profiles during login", async () => {
    mocks.profile.mockResolvedValue(null);
    const res = await POST(request({ action: "verify", intent: "login", email: "user@example.com", code: "123456" }));
    expect(res.status).toBe(403);
    expect(mocks.ensure).not.toHaveBeenCalled();
    expect(res.headers.get("set-cookie")).toBeNull();
  });
  it("records consent and creates the profile before setting a signup session", async () => {
    mocks.profile.mockResolvedValue(null);
    const res = await POST(request({ action: "verify", intent: "signup", acceptedTerms: true, email: "user@example.com", code: "123456", next: "//evil.example" }));
    expect(mocks.ensure).toHaveBeenCalledOnce();
    expect(mocks.legal).toHaveBeenCalledTimes(2);
    expect(await res.json()).toEqual({ ok: true, next: "/projects?tab=verse" });
  });
});
