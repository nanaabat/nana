/**
 * Active host model preference (Echo / ORWD / Mist / Inum combos).
 * Cookie + optional header keep web, desk, and CAD clients aligned.
 */

import { cookies } from "next/headers";

export const OOO_HOST_MODEL_COOKIE = "esi_ooo_host_model_id";
export const OOO_HOST_MODEL_HEADER = "x-ooo-host-model";

export function hostModelIdFromRequest(request: Request): string | null {
  const header = request.headers.get(OOO_HOST_MODEL_HEADER)?.trim();
  if (header) return header;
  const url = new URL(request.url);
  const q = url.searchParams.get("host_model")?.trim();
  if (q) return q;
  return null;
}

export async function hostModelIdFromCookie(): Promise<string | null> {
  try {
    const jar = await cookies();
    const v = jar.get(OOO_HOST_MODEL_COOKIE)?.value?.trim();
    return v || null;
  } catch {
    return null;
  }
}

export function hostModelCookieOptions(maxAgeSec = 60 * 60 * 24 * 365) {
  return {
    httpOnly: false,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSec,
    secure: process.env.NODE_ENV === "production",
  };
}
