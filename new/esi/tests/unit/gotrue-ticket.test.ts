import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GOTRUE_TICKET_GRACE_MS,
  parseGoTrueSessionCookies,
  trustLocalAccessToken,
  trustLocalCookieSession,
} from "@/lib/auth/gotrue-ticket";

const SECRET = "unit-test-gotrue-hmac-secret";

function b64url(obj: object): string {
  return Buffer.from(JSON.stringify(obj))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function signHs256(
  payload: Record<string, unknown>,
  secret = SECRET,
  header: Record<string, unknown> = { alg: "HS256", typ: "JWT" },
): string {
  const h = b64url(header);
  const p = b64url(payload);
  const sig = createHmac("sha256", secret).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${sig}`;
}

function liveClaims(extra: Record<string, unknown> = {}) {
  return {
    sub: "user-1",
    email: "pilot@tryesi.com",
    role: "authenticated",
    aud: "authenticated",
    iss: "https://auth.tryesi.com/auth/v1",
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...extra,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("trustLocalAccessToken HMAC", () => {
  it("accepts a live HS256 token signed with GOTRUE_JWT_SECRET", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", SECRET);
    const token = signHs256(liveClaims());
    const ticket = await trustLocalAccessToken(token, { hasRefresh: false });
    expect(ticket.ok).toBe(true);
    expect(ticket.reason).toBe("ok");
    expect(ticket.grace).toBe(false);
    expect(ticket.user?.id).toBe("user-1");
    expect(ticket.user?.email).toBe("pilot@tryesi.com");
  });

  it("rejects a bad HMAC signature when the secret is set", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", SECRET);
    const token = signHs256(liveClaims(), "other-secret");
    const ticket = await trustLocalAccessToken(token, { hasRefresh: false });
    expect(ticket.ok).toBe(false);
    expect(ticket.reason).toBe("bad_signature");
  });

  it("rejects leftover supabase.co issuers", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", SECRET);
    const token = signHs256(
      liveClaims({
        iss: "https://etboiirlkvsrlfgwwsaj.supabase.co/auth/v1",
      }),
    );
    const ticket = await trustLocalAccessToken(token, { hasRefresh: false });
    expect(ticket.ok).toBe(false);
    expect(ticket.reason).toBe("incompatible");
  });

  it("allows grace (expired within 7d) when a refresh token is present", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", SECRET);
    const token = signHs256(
      liveClaims({
        exp: Math.floor((Date.now() - 2 * 24 * 60 * 60 * 1000) / 1000),
      }),
    );
    const ticket = await trustLocalAccessToken(token, { hasRefresh: true });
    expect(ticket.ok).toBe(true);
    expect(ticket.grace).toBe(true);
  });

  it("rejects beyond grace even when a refresh token is present", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", SECRET);
    const token = signHs256(
      liveClaims({
        exp: Math.floor((Date.now() - GOTRUE_TICKET_GRACE_MS - 60_000) / 1000),
      }),
    );
    const ticket = await trustLocalAccessToken(token, { hasRefresh: true });
    expect(ticket.ok).toBe(false);
    expect(ticket.reason).toBe("expired");
  });
});

describe("parseGoTrueSessionCookies", () => {
  it("reassembles chunked sb-*-auth-token cookies and skips code-verifier", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", SECRET);
    const token = signHs256(liveClaims());
    const session = JSON.stringify({
      access_token: token,
      refresh_token: "refresh-1",
      token_type: "bearer",
    });
    const mid = Math.ceil(session.length / 2);
    const cookies = [
      { name: "sb-auth-auth-token.0", value: session.slice(0, mid) },
      { name: "sb-auth-auth-token.1", value: session.slice(mid) },
      { name: "sb-auth-auth-token-code-verifier", value: "pkce-should-skip" },
    ];
    const parsed = parseGoTrueSessionCookies(cookies);
    expect(parsed.malformed).toBe(false);
    expect(parsed.accessToken).toBe(token);
    expect(parsed.refreshToken).toBe("refresh-1");

    const ticket = await trustLocalCookieSession(cookies);
    expect(ticket.ok).toBe(true);
    expect(ticket.refreshToken).toBe("refresh-1");
    expect(ticket.user?.email).toBe("pilot@tryesi.com");
  });
});
