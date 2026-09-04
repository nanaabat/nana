import { describe, expect, it } from "vitest";
import {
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
      "p4x2q8.tryesi.com",
      "line.tryesi.com",
    ]) {
      expect(hostnameAllowsSharedAuthCookie(host)).toBe(true);
      expect(supabaseCookieOptionsForHost(host).domain).toBe(".tryesi.com");
    }
  });

  it("keeps test and local host-only so identity planes stay separate", () => {
    for (const host of ["m7k9n2.tryesi.com", "localhost", "127.0.0.1", "esi-test.vercel.app"]) {
      expect(hostnameAllowsSharedAuthCookie(host)).toBe(false);
      expect(supabaseCookieOptionsForHost(host).domain).toBeUndefined();
    }
  });

  it("merges domain onto Set-Cookie options", () => {
    const merged = withSupabaseCookieDomain("ii.tryesi.com", { httpOnly: false, path: "/" });
    expect(merged.domain).toBe(".tryesi.com");
    expect(merged.sameSite).toBe("lax");
    expect(merged.maxAge).toBeGreaterThan(30 * 24 * 60 * 60);
  });
});
