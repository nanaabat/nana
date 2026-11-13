import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import {
  createPkcePair,
  encodeGoTrueSessionCookieParts,
  gotrueSessionCookieName,
  parseGoTrueTokenSession,
  sealOAuthFlow,
  unsealOAuthFlow,
  buildGoogleAuthorizeUrl,
} from "@/lib/auth/gotrue-oauth-flow";
import { parseGoTrueSessionCookies } from "@/lib/auth/gotrue-ticket";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("googleAuthStartPath", () => {
  it("is a same-origin GET that carries intent and next", () => {
    expect(googleAuthStartPath("login", "/explore")).toBe(
      "/api/auth/google?intent=login&next=%2Fexplore",
    );
    expect(googleAuthStartPath("signup", "https://evil.example")).toBe(
      "/api/auth/google?intent=signup",
    );
  });
});

describe("buildAuthCallbackUrl flow", () => {
  it("puts the sealed flow on the callback so Safari tabs are not required", () => {
    expect(
      buildAuthCallbackUrl("https://www.tryesi.com", "login", "sealed-flow"),
    ).toBe("https://esixvv.com/auth/callback?intent=login&f=sealed-flow");
  });
});

describe("oauth flow seal", () => {
  it("round-trips PKCE verifier and rejects expired blobs", () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", "unit-test-oauth-flow-secret");
    const { verifier } = createPkcePair();
    const sealed = sealOAuthFlow({ verifier, intent: "login" }, 1_000);
    expect(unsealOAuthFlow(sealed, 1_000)?.verifier).toBe(verifier);
    expect(unsealOAuthFlow(sealed, 1_000 + 16 * 60 * 1000)).toBeNull();
    expect(unsealOAuthFlow("not-a-token")).toBeNull();
  });
});

describe("buildGoogleAuthorizeUrl", () => {
  it("starts Google from GoTrue with server PKCE", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    const url = new URL(
      buildGoogleAuthorizeUrl({
        origin: "https://tryesi.com",
        intent: "login",
        flow: "sealed",
        challenge: "abc",
      }),
    );
    expect(url.origin).toBe("https://auth.tryesi.com");
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("code_challenge")).toBe("abc");
    expect(url.searchParams.get("code_challenge_method")).toBe("s256");
    expect(url.searchParams.get("redirect_to")).toBe(
      "https://esixvv.com/auth/callback?intent=login&f=sealed",
    );
  });

  it("returns Google sign-in to the host that started it", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    for (const host of ["wedoudin.com", "esixvv.com", "ii.tryesi.com", "vault.tryesi.com"]) {
      const url = new URL(
        buildGoogleAuthorizeUrl({
          origin: `https://${host}`,
          intent: "signup",
          flow: "sealed",
          challenge: "abc",
        }),
      );
      expect(url.origin).toBe("https://auth.tryesi.com");
      expect(url.pathname).toBe("/auth/v1/authorize");
      expect(url.searchParams.get("redirect_to")).toBe(
        `https://${host}/auth/callback?intent=signup&f=sealed`,
      );
    }
  });
});

describe("gotrue session cookies", () => {
  it("names cookies from the GoTrue host and round-trips through the ticket parser", () => {
    expect(gotrueSessionCookieName("https://auth.tryesi.com")).toBe(
      "sb-auth-auth-token",
    );
    const session = parseGoTrueTokenSession({
      access_token: "aaa.bbb.ccc",
      refresh_token: "refresh-1",
      expires_in: 3600,
      token_type: "bearer",
    });
    expect(session?.refreshToken).toBe("refresh-1");
    const parts = encodeGoTrueSessionCookieParts(
      session!,
      "https://auth.tryesi.com",
    );
    const parsed = parseGoTrueSessionCookies(parts);
    expect(parsed.accessToken).toBe("aaa.bbb.ccc");
    expect(parsed.refreshToken).toBe("refresh-1");
  });
});
