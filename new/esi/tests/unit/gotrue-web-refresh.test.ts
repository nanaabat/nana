import { describe, expect, it } from "vitest";
import {
  accessTokenNearExpiry,
  isDocumentNavigation,
  ticketNeedsWebRefresh,
  WEB_REFRESH_SKEW_MS,
} from "@/lib/auth/gotrue-web-refresh";
import type { GoTrueTicket } from "@/lib/auth/gotrue-ticket";

function headers(init: Record<string, string>) {
  return new Headers(init);
}

function jwtWithExp(expSeconds: number) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url",
  );
  const payload = Buffer.from(JSON.stringify({ exp: expSeconds })).toString("base64url");
  return `${header}.${payload}.sig`;
}

const liveTicket: GoTrueTicket = {
  ok: true,
  reason: "ok",
  user: null,
  accessToken: jwtWithExp(Math.floor(Date.now() / 1000) + 3600),
  refreshToken: "refresh-1",
  grace: false,
};

describe("isDocumentNavigation", () => {
  it("refreshes real page opens, not API or RSC", () => {
    expect(
      isDocumentNavigation({
        headers: headers({ "sec-fetch-dest": "document" }),
        nextUrl: { pathname: "/explore" },
      }),
    ).toBe(true);
    expect(
      isDocumentNavigation({
        headers: headers({ rsc: "1", "sec-fetch-dest": "empty" }),
        nextUrl: { pathname: "/explore" },
      }),
    ).toBe(false);
    expect(
      isDocumentNavigation({
        headers: headers({ "sec-fetch-dest": "document" }),
        nextUrl: { pathname: "/api/auth/sign-out" },
      }),
    ).toBe(false);
  });
});

describe("ticketNeedsWebRefresh", () => {
  it("does not refresh a live session with more than 10 minutes left", () => {
    expect(ticketNeedsWebRefresh(liveTicket)).toBe(false);
  });

  it("refreshes grace and expired tickets that still have a refresh token", () => {
    expect(
      ticketNeedsWebRefresh({
        ...liveTicket,
        ok: false,
        reason: "expired",
        grace: false,
      }),
    ).toBe(true);
    expect(
      ticketNeedsWebRefresh({
        ...liveTicket,
        grace: true,
      }),
    ).toBe(true);
    expect(
      ticketNeedsWebRefresh({
        ...liveTicket,
        refreshToken: null,
        ok: false,
        reason: "expired",
      }),
    ).toBe(false);
  });
});

describe("accessTokenNearExpiry", () => {
  it("treats missing exp as needing refresh", () => {
    expect(accessTokenNearExpiry("not-a-jwt")).toBe(true);
  });

  it("uses the 10 minute skew window", () => {
    expect(WEB_REFRESH_SKEW_MS).toBe(10 * 60 * 1000);
  });
});
