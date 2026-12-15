import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { clientIpKey } from "@/lib/analytics/landing-security";

export const DOUD_CLICK_COOKIE = "doud_click";
const DEVICE_MAX_AGE = 180 * 24 * 60 * 60;

export function hashClickToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashClickIp(request: Request): string {
  return createHash("sha256").update(`doud-click:${clientIpKey(request)}`).digest("hex");
}

export function deviceCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEVICE_MAX_AGE,
  };
}

export async function readDeviceToken(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(DOUD_CLICK_COOKIE)?.value?.trim();
  return token || null;
}

export function clickJson(body: unknown, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function cleanClickToken(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const token = value.trim();
  if (token.length < 20 || token.length > 128) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  return token;
}

export function withDeviceCookie(response: NextResponse, token: string) {
  response.cookies.set(DOUD_CLICK_COOKIE, token, deviceCookieOptions());
  return response;
}
