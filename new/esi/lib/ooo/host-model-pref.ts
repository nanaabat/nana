/**
 * Active host model preference (Echo / ORWD / Mist / Inum combos).
 *
 * Resolution (all surfaces): header → server user pref → cookie → default entitled.
 * Server preference lives in `user_preferences.preferences.ooo_host_model_id`
 * (account-scoped; not per vault/project). Cookie + `~/.esi/host-model.json`
 * are local mirrors for web/CAD.
 */

import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/db/server";

export const OOO_HOST_MODEL_COOKIE = "esi_ooo_host_model_id";
export const OOO_HOST_MODEL_HEADER = "x-ooo-host-model";
/** Key inside `user_preferences.preferences` jsonb. */
export const OOO_HOST_MODEL_PREF_KEY = "ooo_host_model_id";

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

function prefIdFromRaw(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const v = (raw as Record<string, unknown>)[OOO_HOST_MODEL_PREF_KEY];
  if (typeof v !== "string") return null;
  const id = v.trim();
  return id || null;
}

/** Account-scoped preference from `user_preferences` (null when anonymous / missing). */
export async function hostModelIdFromUserPreferences(
  userId: string | null | undefined,
): Promise<string | null> {
  if (!userId) return null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("user_preferences")
      .select("preferences")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return null;
    return prefIdFromRaw(data?.preferences);
  } catch {
    return null;
  }
}

/**
 * Persist preferred host model for the signed-in account.
 * Merges into existing jsonb so General Desk prefs are not wiped.
 */
export async function saveHostModelIdToUserPreferences(
  userId: string,
  modelId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: existing, error: readErr } = await supabase
      .from("user_preferences")
      .select("preferences")
      .eq("user_id", userId)
      .maybeSingle();

    if (readErr) {
      const msg = String(readErr.message || "");
      if (/user_preferences|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
        return { ok: false, message: msg };
      }
      return { ok: false, message: msg };
    }

    const prev =
      existing?.preferences && typeof existing.preferences === "object"
        ? { ...(existing.preferences as Record<string, unknown>) }
        : {};
    const next = { ...prev, [OOO_HOST_MODEL_PREF_KEY]: modelId };

    const { error: writeErr } = await supabase.from("user_preferences").upsert(
      {
        user_id: userId,
        preferences: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id", ignoreDuplicates: false },
    );

    if (writeErr) return { ok: false, message: String(writeErr.message || "") };
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Preferred host model id for this request/account.
 * Order: request header/query → server user pref → cookie → null (caller uses entitled default).
 */
export async function resolvePreferredHostModelId(
  request: Request,
  userId: string | null | undefined,
): Promise<string | null> {
  return (
    hostModelIdFromRequest(request) ??
    (await hostModelIdFromUserPreferences(userId)) ??
    (await hostModelIdFromCookie()) ??
    null
  );
}
