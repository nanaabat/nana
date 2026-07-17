import { describe, expect, it } from "vitest";
import {
  desktopAuthClientError,
  desktopAuthErrorBodyLeaksSecrets,
  evaluateDesktopExchangeClaim,
  type DesktopExchangeRow,
} from "@/lib/desktop/exchange-claim";

function baseRow(over: Partial<DesktopExchangeRow> = {}): DesktopExchangeRow {
  return {
    id: "row-1",
    status: "authenticated",
    user_id: "user-1",
    device_id: "device-1",
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    supabase_access_token: "access-token",
    supabase_refresh_token: "refresh-token",
    ...over,
  };
}

describe("evaluateDesktopExchangeClaim", () => {
  it("accepts a fresh authenticated row for the same device", () => {
    expect(evaluateDesktopExchangeClaim(baseRow(), "device-1")).toEqual({ ok: true });
  });

  it("rejects missing row and device mismatch", () => {
    expect(evaluateDesktopExchangeClaim(null, "device-1")).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(evaluateDesktopExchangeClaim(baseRow(), "other")).toMatchObject({
      ok: false,
      status: 401,
    });
  });

  it("rejects expired rows and asks callers to clear tokens", () => {
    const decision = evaluateDesktopExchangeClaim(
      baseRow({ expires_at: new Date(Date.now() - 1000).toISOString() }),
      "device-1",
    );
    expect(decision).toMatchObject({ ok: false, status: 401, markExpired: true });
  });

  it("rejects already exchanged / expired status", () => {
    expect(
      evaluateDesktopExchangeClaim(baseRow({ status: "exchanged" }), "device-1"),
    ).toMatchObject({ ok: false, status: 401 });
    expect(
      evaluateDesktopExchangeClaim(baseRow({ status: "expired" }), "device-1"),
    ).toMatchObject({ ok: false, status: 401 });
  });

  it("returns 409 while handoff is still pending", () => {
    expect(
      evaluateDesktopExchangeClaim(baseRow({ status: "pending" }), "device-1"),
    ).toMatchObject({ ok: false, status: 409 });
  });

  it("returns 500 when authenticated but token missing", () => {
    expect(
      evaluateDesktopExchangeClaim(baseRow({ supabase_access_token: null }), "device-1"),
    ).toMatchObject({ ok: false, status: 500 });
  });
});

describe("desktopAuthClientError / leak detector", () => {
  it("strips token-like extra fields from client error bodies", () => {
    const { body } = desktopAuthClientError(401, "Invalid or expired exchange key", {
      status: "pending",
      refresh_token: "leak",
      email: "a@b.com",
    });
    expect(body).toEqual({ error: "Invalid or expired exchange key", status: "pending" });
    expect(desktopAuthErrorBodyLeaksSecrets(body)).toBe(false);
  });

  it("flags bodies that include session material", () => {
    expect(
      desktopAuthErrorBodyLeaksSecrets({
        error: "x",
        refresh_token: "abc",
      }),
    ).toBe(true);
    expect(desktopAuthErrorBodyLeaksSecrets({ error: "Invalid or expired exchange key" })).toBe(
      false,
    );
  });
});
