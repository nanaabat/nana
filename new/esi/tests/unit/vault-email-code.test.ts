import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  generate: vi.fn(), profile: vi.fn(), mail: vi.fn(),
}));
vi.mock("@/config/env", () => ({ env: { SUPABASE_SERVICE_ROLE_KEY: "admin-key" } }));
vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({ auth: { admin: { generateLink: mocks.generate } } }),
}));
vi.mock("@/lib/db/profiles", () => ({ getProfileByUserId: mocks.profile }));
vi.mock("@/lib/email/resend", () => ({ isResendConfigured: () => true, sendResendEmail: mocks.mail }));
import { deliverVaultEmailCode, verifyVaultEmailCode } from "@/lib/auth/vault-email-code";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-key");
  mocks.profile.mockResolvedValue({ user_id: "u1" });
  mocks.generate.mockResolvedValue({ data: { properties: { email_otp: "123456", action_link: "SECRET_LINK", hashed_token: "SECRET_HASH" } }, error: null });
  mocks.mail.mockResolvedValue({ ok: true });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Vault email code delivery", () => {
  it("does not create or mail an account for unknown login email", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ users: [] })));
    await deliverVaultEmailCode("unknown@example.com", false);
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });
  it("requires an exact email and existing profile before generating a login code", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ users: [{ id: "u1", email: "other@example.com" }] })));
    await deliverVaultEmailCode("user@example.com", false);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("sends only the code and in-app instructions", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ users: [{ id: "u1", email: "user@example.com" }] })));
    await deliverVaultEmailCode("user@example.com", false);
    expect(mocks.mail).toHaveBeenCalledOnce();
    const payload = JSON.stringify(mocks.mail.mock.calls[0]);
    expect(payload).toContain("123456");
    expect(payload).toContain("Home Screen");
    expect(payload).not.toContain("SECRET");
  });
  it("reports delivery failure without treating it as a session", async () => {
    mocks.mail.mockResolvedValue({ ok: false });
    await expect(deliverVaultEmailCode("user@example.com", true)).rejects.toThrow("Code delivery");
  });
});
describe("Vault code verification", () => {
  it("uses public verification and rejects invalid/expired/replayed codes", async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ error: "expired" }, { status: 401 }));
    vi.stubGlobal("fetch", fetcher);
    expect(await verifyVaultEmailCode("user@example.com", "123456")).toBeNull();
    const options = fetcher.mock.calls[0][1];
    expect(JSON.parse(options.body)).toEqual({ email: "user@example.com", token: "123456", type: "email" });
    expect(options.headers.Authorization).toBe("Bearer public-key");
  });
  it("requires the verified session email to match", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      access_token: "token", user: { id: "u1", email: "other@example.com" },
    })));
    expect(await verifyVaultEmailCode("user@example.com", "123456")).toBeNull();
  });
});
