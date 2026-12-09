import { describe, expect, it, vi } from "vitest";
import {
  expireGoTrueCookieOptionSets,
  hostnameAllowsSharedAuthCookie,
  supabaseCookieOptionsForHost,
  withSupabaseCookieDomain,
} from "@/lib/auth/supabase-cookie-options";

describe("supabase cookie options (stay signed in)", () => {
  it("shares .tryesi.com on prod product hosts", () => {
    for (const host of [
      "tryesi.com",
      "www.tryesi.com",
      "ii.tryesi.com",
      "vault.tryesi.com",
      "line.tryesi.com",
    ]) {
      expect(hostnameAllowsSharedAuthCookie(host)).toBe(true);
      expect(supabaseCookieOptionsForHost(host).domain).toBe(".tryesi.com");
    }
  });

  it("keeps esixvv.com host-only so it does not take the .tryesi.com cookie", () => {
    expect(hostnameAllowsSharedAuthCookie("esixvv.com")).toBe(false);
    expect(hostnameAllowsSharedAuthCookie("www.esixvv.com")).toBe(false);
    expect(supabaseCookieOptionsForHost("esixvv.com").domain).toBeUndefined();
  });

  it("keeps p4x2q8 host-only so admin beta is not the shared identity plane", () => {
    expect(hostnameAllowsSharedAuthCookie("p4x2q8.tryesi.com")).toBe(false);
    expect(supabaseCookieOptionsForHost("p4x2q8.tryesi.com").domain).toBeUndefined();
  });

  it("keeps test and local host-only so identity planes stay separate", () => {
    for (const host of ["m7k9n2.tryesi.com", "localhost", "127.0.0.1", "esi-test.vercel.app"]) {
      expect(hostnameAllowsSharedAuthCookie(host)).toBe(false);
      expect(supabaseCookieOptionsForHost(host).domain).toBeUndefined();
    }
  });

  it("forces httpOnly on shared and host-only cookies", () => {
    expect(supabaseCookieOptionsForHost("tryesi.com").httpOnly).toBe(true);
    expect(supabaseCookieOptionsForHost("localhost").httpOnly).toBe(true);
    const merged = withSupabaseCookieDomain("ii.tryesi.com", { httpOnly: false, path: "/" });
    expect(merged.httpOnly).toBe(true);
    expect(merged.domain).toBe(".tryesi.com");
    expect(merged.sameSite).toBe("lax");
    expect(merged.maxAge).toBeGreaterThan(30 * 24 * 60 * 60);
  });

  it("gives wedoudin.com .wedoudin.com and does not borrow .tryesi.com", () => {
    expect(hostnameAllowsSharedAuthCookie("www.wedoudin.com")).toBe(true);
    expect(supabaseCookieOptionsForHost("www.wedoudin.com").domain).toBe(".wedoudin.com");
    expect(supabaseCookieOptionsForHost("wedoudin.com").domain).toBe(".wedoudin.com");
    expect(supabaseCookieOptionsForHost("esixvv.com").domain).toBeUndefined();
  });

  it("uses NEXT_PUBLIC_AUTH_COOKIE_DOMAIN only on a host under that parent", () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_COOKIE_DOMAIN", ".wedoudin.com");
    expect(supabaseCookieOptionsForHost("www.wedoudin.com").domain).toBe(".wedoudin.com");
    expect(supabaseCookieOptionsForHost("ii.tryesi.com").domain).toBeUndefined();
    vi.unstubAllEnvs();
  });

  it("expireGoTrueCookieOptionSets includes .tryesi.com on product hosts", () => {
    const sets = expireGoTrueCookieOptionSets("tryesi.com");
    expect(sets.some((s) => s.domain === ".tryesi.com")).toBe(true);
    expect(sets.every((s) => s.maxAge === 0 && s.httpOnly === true)).toBe(true);
  });
});
