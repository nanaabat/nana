import { describe, expect, it } from "vitest";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { authReturnOrigin, canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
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

  it("leaves Doud, II.I, Vault, legacy, preview, and local origins unchanged", () => {
    expect(canonicalWebOrigin("https://wedoudin.com")).toBe("https://wedoudin.com");
    expect(canonicalWebOrigin("https://www.wedoudin.com")).toBe("https://www.wedoudin.com");
    expect(canonicalWebOrigin("https://p4x2q8.tryesi.com")).toBe("https://p4x2q8.tryesi.com");
    expect(canonicalWebOrigin("https://ii.tryesi.com")).toBe("https://ii.tryesi.com");
    expect(canonicalWebOrigin("https://vault.tryesi.com")).toBe("https://vault.tryesi.com");
    expect(canonicalWebOrigin("https://legacy.tryesi.com")).toBe("https://legacy.tryesi.com");
    expect(canonicalWebOrigin("http://localhost:3000")).toBe("http://localhost:3000");
  });
});

describe("authReturnOrigin", () => {
  function request(host: string, url = "https://esixvv.com/api/auth/google") {
    return authReturnOrigin({
      url,
      headers: new Headers({
        "x-forwarded-host": host,
        "x-forwarded-proto": host.startsWith("localhost") ? "http" : "https",
      }),
    });
  }

  it("uses the visited host even when the request URL is the ESI origin", () => {
    expect(request("wedoudin.com")).toBe("https://wedoudin.com");
    expect(request("esixvv.com")).toBe("https://esixvv.com");
    expect(request("ii.tryesi.com")).toBe("https://ii.tryesi.com");
    expect(request("vault.tryesi.com")).toBe("https://vault.tryesi.com");
    expect(request("legacy.tryesi.com")).toBe("https://legacy.tryesi.com");
    expect(request("localhost:3000", "https://esixvv.com/api/auth/google")).toBe(
      "http://localhost:3000",
    );
  });

  it("keeps tryesi.com callbacks on esixvv.com because those hosts 308", () => {
    expect(request("tryesi.com")).toBe("https://esixvv.com");
    expect(request("www.tryesi.com")).toBe("https://esixvv.com");
    expect(request("www.esixvv.com")).toBe("https://esixvv.com");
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

  it("finishes each production host on that host", () => {
    expect(buildAuthCallbackUrl("https://wedoudin.com", "login")).toBe(
      "https://wedoudin.com/auth/callback?intent=login",
    );
    expect(buildAuthCallbackUrl("https://wedoudin.com", "signup")).toBe(
      "https://wedoudin.com/auth/callback?intent=signup",
    );
    expect(buildAuthCallbackUrl("https://esixvv.com", "login")).toBe(
      "https://esixvv.com/auth/callback?intent=login",
    );
    expect(buildAuthCallbackUrl("https://esixvv.com", "signup")).toBe(
      "https://esixvv.com/auth/callback?intent=signup",
    );
    expect(buildAuthCallbackUrl("https://ii.tryesi.com", "login")).toBe(
      "https://ii.tryesi.com/auth/callback?intent=login",
    );
    expect(buildAuthCallbackUrl("https://ii.tryesi.com", "signup")).toBe(
      "https://ii.tryesi.com/auth/callback?intent=signup",
    );
    expect(buildAuthCallbackUrl("https://vault.tryesi.com", "login")).toBe(
      "https://vault.tryesi.com/auth/callback?intent=login",
    );
    expect(buildAuthCallbackUrl("https://vault.tryesi.com", "signup")).toBe(
      "https://vault.tryesi.com/auth/callback?intent=signup",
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
