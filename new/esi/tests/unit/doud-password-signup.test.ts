import { beforeEach, describe, expect, it, vi } from "vitest";
import { DOUD_VERCEL_PROJECT_ID } from "@/lib/config/doud-vercel-project";
import { sealOAuthFlow } from "@/lib/auth/gotrue-oauth-flow";

const h = vi.hoisted(() => ({
  signup: vi.fn(),
  exchange: vi.fn(),
  profile: vi.fn(),
  ensure: vi.fn(),
  deleteUser: vi.fn(),
  created: false,
  jar: new Map<string, string>(),
}));

vi.mock("@/lib/auth/gotrue-oauth-flow", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/gotrue-oauth-flow")>();
  return {
    ...actual,
    isGoTruePublicConfigured: () => true,
    gotrueSignUpEmail: h.signup,
    exchangePkceCode: h.exchange,
  };
});

vi.mock("@/lib/db/profiles", () => ({
  getProfileByUserId: h.profile,
  ensureProfileForUser: h.ensure,
  updateProfileForUser: vi.fn(async () => null),
}));

vi.mock("@/lib/doud-campus/opening-session", () => ({
  automaticPathForCampusMember: async () => null,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = h.jar.get(name);
      return value ? { value } : undefined;
    },
    delete: (name: string) => {
      h.jar.delete(name);
    },
    set: () => undefined,
  }),
  headers: async () => new Headers(),
}));

import { POST as signupEmail } from "@/app/api/auth/signup-email/route";
import { GET as authCallback } from "@/app/auth/callback/route";
import * as serviceRole from "@/lib/db/service-role";

const user = {
  id: "user-1",
  email: "ada@wedoudin.com",
  app_metadata: {},
  user_metadata: {},
};

function session() {
  return {
    accessToken: "aaa.bbb.ccc",
    refreshToken: "refresh-1",
    expiresIn: 3600,
    expiresAt: 2_000_000_000,
    tokenType: "bearer",
    user,
  };
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("GOTRUE_JWT_SECRET", "unit-test-oauth-flow-secret");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.wedoudin.com");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  h.signup.mockReset();
  h.exchange.mockReset();
  h.profile.mockReset();
  h.ensure.mockReset();
  h.deleteUser.mockReset();
  h.created = false;
  h.jar.clear();
  h.signup.mockResolvedValue({
    session: null,
    user: { id: user.id, email: user.email },
    needsEmail: true,
    error: null,
  });
  h.profile.mockImplementation(async () => (h.created ? { user_id: user.id, handle: "ada", onboarding_complete: false } : null));
  h.ensure.mockImplementation(async () => {
    h.created = true;
    return { user_id: user.id, handle: "ada", onboarding_complete: false };
  });
  h.exchange.mockResolvedValue({ session: session(), error: null });
  h.deleteUser.mockResolvedValue({ data: {}, error: null });
});

describe("Doud password sign-up", () => {
  it("asks GoTrue for a PKCE confirm link and keeps the verifier", async () => {
    vi.stubEnv("VERCEL_PROJECT_ID", DOUD_VERCEL_PROJECT_ID);
    const res = await signupEmail(
      new Request("https://www.wedoudin.com/api/auth/signup-email", {
        method: "POST",
        headers: { host: "www.wedoudin.com", "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@wedoudin.com", password: "password1", next: "/explore" }),
      }),
    );
    expect(res.status).toBe(200);
    const sent = h.signup.mock.calls[0][0] as { challenge?: string; redirectTo: string };
    expect(sent.challenge).toBeTruthy();
    const redirect = new URL(sent.redirectTo);
    expect(redirect.searchParams.get("intent")).toBe("signup");
    expect(redirect.searchParams.get("f")).toBeTruthy();
    expect(res.headers.get("set-cookie")).toContain("esi_oauth_flow");
    expect(h.ensure).toHaveBeenCalled();
  });

  it("leaves Esi password sign-up on the implicit confirm link", async () => {
    vi.stubEnv("VERCEL_PROJECT_ID", "prj_esi_main");
    vi.stubEnv("NEXT_PUBLIC_SITE_MARK", "esi");
    const res = await signupEmail(
      new Request("https://esixvv.com/api/auth/signup-email", {
        method: "POST",
        headers: { host: "esixvv.com", "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@esixvv.com", password: "password1", next: "/explore" }),
      }),
    );
    expect(res.status).toBe(200);
    const sent = h.signup.mock.calls[0][0] as { challenge?: string; redirectTo: string };
    expect(sent.challenge).toBeUndefined();
    expect(new URL(sent.redirectTo).searchParams.get("f")).toBeNull();
    expect(res.headers.get("set-cookie") ?? "").not.toContain("esi_oauth_flow");
    expect(h.ensure).not.toHaveBeenCalled();
  });
});

describe("Doud auth callback", () => {
  it("exchanges a password confirm code and opens /welcome", async () => {
    vi.stubEnv("VERCEL_PROJECT_ID", DOUD_VERCEL_PROJECT_ID);
    const flow = sealOAuthFlow({
      verifier: "verifier-verifier-verifier",
      intent: "signup",
      next: "/welcome?next=/workspace",
    });
    const res = await authCallback(
      new Request(`https://www.wedoudin.com/auth/callback?code=confirm-code&f=${encodeURIComponent(flow)}`, {
        headers: { host: "www.wedoudin.com" },
      }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://www.wedoudin.com/welcome");
    expect(h.exchange).toHaveBeenCalledWith("confirm-code", "verifier-verifier-verifier");
    expect(h.ensure).toHaveBeenCalled();
    expect(h.deleteUser).not.toHaveBeenCalled();
  });

  it("creates a profile on first email-link login and does not delete the GoTrue user", async () => {
    vi.stubEnv("VERCEL_PROJECT_ID", DOUD_VERCEL_PROJECT_ID);
    const flow = sealOAuthFlow({
      verifier: "verifier-verifier-verifier",
      intent: "login",
      next: "/meet-doud",
    });
    const res = await authCallback(
      new Request(`https://www.wedoudin.com/auth/callback?code=login-code&intent=login&f=${encodeURIComponent(flow)}`, {
        headers: { host: "www.wedoudin.com" },
      }),
    );
    expect(res.headers.get("location")).toBe("https://www.wedoudin.com/meet-doud");
    expect(h.ensure).toHaveBeenCalled();
    expect(h.deleteUser).not.toHaveBeenCalled();
  });

  it("still deletes an Esi login that has no profile", async () => {
    vi.spyOn(serviceRole, "createSupabaseServiceRoleClient").mockReturnValue({
      auth: { admin: { deleteUser: h.deleteUser } },
    } as unknown as ReturnType<typeof serviceRole.createSupabaseServiceRoleClient>);
    vi.stubEnv("VERCEL_PROJECT_ID", "prj_esi_main");
    vi.stubEnv("NEXT_PUBLIC_SITE_MARK", "esi");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://esixvv.com");
    const flow = sealOAuthFlow({
      verifier: "verifier-verifier-verifier",
      intent: "login",
      next: "/workspace",
    });
    const res = await authCallback(
      new Request(`https://esixvv.com/auth/callback?code=login-code&intent=login&f=${encodeURIComponent(flow)}`, {
        headers: { host: "esixvv.com" },
      }),
    );
    expect(res.headers.get("location")).toBe("https://esixvv.com/signup?error=no_account");
    expect(h.deleteUser).toHaveBeenCalledWith("user-1");
    expect(h.ensure).not.toHaveBeenCalled();
  });
});
