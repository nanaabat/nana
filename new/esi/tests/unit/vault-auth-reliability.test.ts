import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { productLoginDestination, VAULT_HOME_PATH } from "@/lib/auth/vault-entry";
import { supabaseCookieOptionsForHost } from "@/lib/auth/supabase-cookie-options";
import { migrateVaultSessionCookies } from "@/lib/auth/vault-cookie-migration";
import { createPkcePair, sealOAuthFlow, unsealOAuthFlow } from "@/lib/auth/gotrue-oauth-flow";
import { applyGoTrueSessionCookies, encodeGoTrueSessionCookieParts } from "@/lib/auth/gotrue-session-cookies";
import { trustLocalCookieSession } from "@/lib/auth/gotrue-ticket";
import { attachRefreshedGoTrueSession } from "@/lib/auth/gotrue-web-refresh";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const host = "vault.tryesi.com";
function jwt(exp: number) {
  const h = Buffer.from(JSON.stringify({ alg: "HS256" })).toString("base64url");
  const p = Buffer.from(JSON.stringify({ sub: "user-1", exp, iss: "https://auth.tryesi.com/auth/v1" })).toString("base64url");
  return h + "." + p + "." + createHmac("sha256", "test-secret").update(h + "." + p).digest("base64url");
}
function session(exp: number) {
  return { accessToken: jwt(exp), refreshToken: "refresh-token", expiresIn: 3600, expiresAt: exp, tokenType: "bearer", user: null };
}
describe("Vault authentication", () => {
  it("defaults Vault to Verse and preserves other products and deep links", () => {
    expect(productLoginDestination(host)).toBe(VAULT_HOME_PATH);
    expect(productLoginDestination(host, "/projects/abc?tab=studio")).toBe("/projects/abc?tab=studio");
    expect(productLoginDestination("tryesi.com")).toBe("/workspace");
    expect(productLoginDestination("ii.tryesi.com", "/explore")).toBe("/explore");
  });
  it.each(["//evil.example", "/\\evil.example", "/\nevil.example", "https://evil.example"])("rejects external or ambiguous destination %j", next => {
    expect(productLoginDestination(host, next)).toBe(VAULT_HOME_PATH);
  });
  it("keeps the phone-home destination without any browser cookie", () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", "test-secret");
    const { verifier } = createPkcePair();
    const sealed = sealOAuthFlow({ verifier, intent: "login", next: "/projects/abc?tab=verse" });
    const flow = unsealOAuthFlow(sealed)!;
    expect(productLoginDestination(host, flow.next)).toBe("/projects/abc?tab=verse");
    expect(unsealOAuthFlow(sealed, Date.now() + 16 * 60 * 1000)).toBeNull();
    expect(unsealOAuthFlow(sealed.slice(0, -8) + "AAAAAAAA")).toBeNull();
  });
  it("shares production cookies while keeping preview identities isolated", () => {
    expect(supabaseCookieOptionsForHost(host).domain).toBe(".tryesi.com");
    expect(supabaseCookieOptionsForHost("ii.tryesi.com").domain).toBe(".tryesi.com");
    for (const stage of ["p4x2q8.tryesi.com", "m7k9n2.tryesi.com", "localhost"]) {
      expect(supabaseCookieOptionsForHost(stage).domain).toBeUndefined();
    }
  });
  it("retires host-only and obsolete chunk cookies without deleting the new shared session", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    const response = NextResponse.redirect("https://" + host + "/projects");
    applyGoTrueSessionCookies(response, session(Math.floor(Date.now() / 1000) + 3600), host);
    migrateVaultSessionCookies(response, host, "sb-auth-auth-token.0=old; sb-auth-auth-token.1=old");
    const set = response.headers.getSetCookie();
    expect(set.some(c => c.startsWith("sb-auth-auth-token=") && c.includes("Domain=.tryesi.com") && !c.includes("Max-Age=0"))).toBe(true);
    expect(set.some(c => c.startsWith("sb-auth-auth-token=") && !c.includes("Domain=") && c.includes("Max-Age=0"))).toBe(true);
    expect(set.some(c => c.startsWith("sb-auth-auth-token.1=") && c.includes("Domain=.tryesi.com") && c.includes("Max-Age=0"))).toBe(true);
  });
  it("does not clear an existing session when no new session was written", () => {
    const response = NextResponse.next();
    migrateVaultSessionCookies(response, host, "sb-auth-auth-token=old");
    expect(response.headers.getSetCookie()).toEqual([]);
  });
  it("makes a renewed token visible to both this request and the browser", async () => {
    vi.stubEnv("GOTRUE_JWT_SECRET", "test-secret");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.tryesi.com");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
    const old = session(Math.floor(Date.now() / 1000) - 8 * 86400);
    const next = session(Math.floor(Date.now() / 1000) + 3600);
    const request = new NextRequest("https://" + host + "/", { headers: {
      cookie: encodeGoTrueSessionCookieParts(old).map(c => c.name + "=" + c.value).join("; "),
      "sec-fetch-dest": "document",
    } });
    const response = NextResponse.next();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      access_token: next.accessToken, refresh_token: "renewed-refresh", expires_in: 3600,
    })));
    const ticket = await attachRefreshedGoTrueSession(request, response, await trustLocalCookieSession(request.cookies.getAll()));
    expect(ticket.ok).toBe(true);
    expect((await trustLocalCookieSession(request.cookies.getAll())).accessToken).toBe(next.accessToken);
    expect(response.cookies.getAll().some(c => c.name.startsWith("sb-"))).toBe(true);
  });
});

describe("Vault service worker", () => {
  it("does not intercept authenticated pages or cache another application's data", async () => {
    const handlers: Record<string, (event: unknown) => void> = {};
    const remove = vi.fn().mockResolvedValue(true);
    runInNewContext(readFileSync(new URL("../../public/vault-sw.js", import.meta.url), "utf8"), {
      URL, Response, self: { location: { origin: "https://" + host }, addEventListener: (name: string, fn: (event: unknown) => void) => { handlers[name] = fn; }, clients: { claim: vi.fn() } },
      caches: { keys: async () => ["esi-vault-shell-v1", "other-app-cache", "esi-vault-assets-v2"], delete: remove },
    });
    for (const path of ["/", "/projects", "/projects?tab=verse", "/login", "/auth/callback", "/api/me", "/u/ada"]) {
      const respondWith = vi.fn();
      handlers.fetch({ request: { url: "https://" + host + path, method: "GET" }, respondWith });
      expect(respondWith).not.toHaveBeenCalled();
    }
    let done: Promise<unknown> = Promise.resolve();
    handlers.activate({ waitUntil: (promise: Promise<unknown>) => { done = promise; } });
    await done;
    expect(remove.mock.calls).toEqual([["esi-vault-shell-v1"]]);
  });
});
