import { describe, expect, it } from "vitest";
import {
  DESKTOP_EXCHANGE_COOKIE,
  DESKTOP_EXCHANGE_COOKIE_MAX_AGE_SEC,
  desktopExchangeCookieOptions,
} from "@/lib/desktop/exchange-cookie";

describe("desktop exchange cookie", () => {
  it("is HttpOnly, SameSite=Lax, and scoped to /", () => {
    const opts = desktopExchangeCookieOptions(true);
    expect(DESKTOP_EXCHANGE_COOKIE).toBe("esi_desktop_exchange_key_hash");
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBe(DESKTOP_EXCHANGE_COOKIE_MAX_AGE_SEC);
    expect(opts.secure).toBe(true);
  });

  it("allows Secure=false only for local http", () => {
    expect(desktopExchangeCookieOptions(false).secure).toBe(false);
  });
});
