import type { NextResponse } from "next/server";
import { sharedAuthCookieDomain } from "@/lib/config/doud-domain-env";
import { isVaultProductHost } from "@/lib/config/public-hosts";

const SESSION_NAME = /^sb-[a-zA-Z0-9_-]+-auth-token(?:\.\d+)?$/;

/**
 * Run last: NextResponse.cookies coalesces names, so append host-only expirations
 * after the shared session and all other cookies have been written.
 * Only migrate when this response actually establishes/refreshes a session.
 */
export function migrateVaultSessionCookies(response: NextResponse, host: string, requestCookie: string | null): NextResponse {
  if (!isVaultProductHost(host)) return response;
  const written = response.cookies.getAll().filter(c => SESSION_NAME.test(c.name) && c.value && c.maxAge !== 0);
  if (!written.length) return response;
  const active = new Set(written.map(c => c.name));
  const bases = new Set(written.map(c => c.name.replace(/\.\d+$/, "")));
  const names = new Set(active);
  for (const part of (requestCookie ?? "").split(";")) {
    const name = part.split("=")[0]?.trim() ?? "";
    if (SESSION_NAME.test(name) && bases.has(name.replace(/\.\d+$/, ""))) names.add(name);
  }
  for (const name of names) {
    response.headers.append("Set-Cookie", name + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax");
    if (!active.has(name)) {
      response.headers.append(
        "Set-Cookie",
        name + `=; Domain=${sharedAuthCookieDomain()}; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
      );
    }
  }
  return response;
}
