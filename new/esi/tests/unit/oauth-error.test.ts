import { describe, expect, it } from "vitest";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import {
  isSupabaseAuthErrorRedirect,
  loginErrorFromSupabaseAuth,
  OAUTH_RECOVERY_ERROR,
  readSupabaseAuthErrorParams,
} from "@/lib/auth/oauth-error";

describe("canonicalWebOrigin", () => {
  it("maps www and apex to production Site URL", () => {
    expect(canonicalWebOrigin("https://www.tryesi.com")).toBe("https://esixvv.com");
    expect(canonicalWebOrigin("https://tryesi.com")).toBe("https://esixvv.com");
    expect(canonicalWebOrigin("https://www.esixvv.com")).toBe("https://esixvv.com");
    expect(canonicalWebOrigin("https://esixvv.com")).toBe("https://esixvv.com");
  });

  it("leaves preview, II.I, and local origins unchanged", () => {
    expect(canonicalWebOrigin("https://p4x2q8.tryesi.com")).toBe("https://p4x2q8.tryesi.com");
    expect(canonicalWebOrigin("https://ii.tryesi.com")).toBe("https://ii.tryesi.com");
    expect(canonicalWebOrigin("https://vault.tryesi.com")).toBe("https://vault.tryesi.com");
    expect(canonicalWebOrigin("http://localhost:3000")).toBe("http://localhost:3000");
  });
});

describe("buildAuthCallbackUrl", () => {
  it("canonicalizes www for OAuth redirectTo", () => {
    expect(buildAuthCallbackUrl("https://www.tryesi.com", "login")).toBe(
      "https://esixvv.com/auth/callback?intent=login",
    );
  });

  it("attaches the server flow token", () => {
    expect(buildAuthCallbackUrl("https://tryesi.com", "signup", "abc")).toBe(
      "https://esixvv.com/auth/callback?intent=signup&f=abc",
    );
  });
});

describe("oauth-error helpers", () => {
  it("detects bad_oauth_state Site URL landings", () => {
    const params = readSupabaseAuthErrorParams(
      new URLSearchParams(
        "error=invalid_request&error_code=bad_oauth_state&error_description=OAuth+state+not+found+or+expired",
      ),
    );
    expect(isSupabaseAuthErrorRedirect(params)).toBe(true);
    expect(loginErrorFromSupabaseAuth(params)).toBe(OAUTH_RECOVERY_ERROR);
  });

  it("ignores app-owned login errors", () => {
    const params = readSupabaseAuthErrorParams(new URLSearchParams("error=auth"));
    expect(isSupabaseAuthErrorRedirect(params)).toBe(false);
  });
});
