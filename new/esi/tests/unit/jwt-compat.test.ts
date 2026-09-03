import { describe, expect, it } from "vitest";
import { isExpiredAccessToken, isIncompatibleSupabaseAccessToken } from "@/lib/auth/jwt-compat";

function b64url(obj: object): string {
  return Buffer.from(JSON.stringify(obj))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fakeJwt(header: object, payload: object): string {
  return `${b64url(header)}.${b64url(payload)}.sig`;
}

describe("isIncompatibleSupabaseAccessToken", () => {
  it("accepts HS256 authenticated tokens from self-host", () => {
    const token = fakeJwt(
      { alg: "HS256", typ: "JWT" },
      {
        role: "authenticated",
        iss: "https://auth.tryesi.com/auth/v1",
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
    );
    expect(isIncompatibleSupabaseAccessToken(token)).toBe(false);
  });

  it("rejects ES256 cloud leftovers that freeze Desk getUser", () => {
    const token = fakeJwt(
      { alg: "ES256", typ: "JWT" },
      {
        role: "authenticated",
        iss: "https://etboiirlkvsrlfgwwsaj.supabase.co/auth/v1",
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
    );
    expect(isIncompatibleSupabaseAccessToken(token)).toBe(true);
  });

  it("rejects supabase.co issuer even when HS256", () => {
    const token = fakeJwt(
      { alg: "HS256", typ: "JWT" },
      {
        role: "authenticated",
        iss: "https://yxpoedffiylcjpbhzumt.supabase.co/auth/v1",
      },
    );
    expect(isIncompatibleSupabaseAccessToken(token)).toBe(true);
  });

  it("rejects non-authenticated role claims (anon / service_role)", () => {
    const anon = fakeJwt(
      { alg: "HS256", typ: "JWT" },
      { role: "anon", iss: "esi-supabase" },
    );
    const service = fakeJwt(
      { alg: "HS256", typ: "JWT" },
      { role: "service_role", iss: "esi-supabase" },
    );
    expect(isIncompatibleSupabaseAccessToken(anon)).toBe(true);
    expect(isIncompatibleSupabaseAccessToken(service)).toBe(true);
  });

  it("returns false for empty token", () => {
    expect(isIncompatibleSupabaseAccessToken("")).toBe(false);
    expect(isIncompatibleSupabaseAccessToken(null)).toBe(false);
  });
});

describe("isExpiredAccessToken", () => {
  it("treats missing or past exp as expired", () => {
    expect(isExpiredAccessToken("")).toBe(true);
    const expired = fakeJwt(
      { alg: "HS256", typ: "JWT" },
      { role: "authenticated", exp: Math.floor(Date.now() / 1000) - 120 },
    );
    expect(isExpiredAccessToken(expired)).toBe(true);
  });

  it("accepts a token that is still inside its exp window", () => {
    const live = fakeJwt(
      { alg: "HS256", typ: "JWT" },
      { role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 },
    );
    expect(isExpiredAccessToken(live)).toBe(false);
  });
});
