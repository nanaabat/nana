import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { createSupabaseServerClient } from "@/lib/db/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";

export type UserPreferencesPayload = {
  share_data: "share" | "minimal" | "none";
  sync_layouts: boolean;
  status_bar: boolean;
  auto_hide_editor: boolean;
  system_notifications: boolean;
  tray_icon: boolean;
  completion_sound: boolean;
  /** Account-scoped OOO host model id (Echo / ORWD / Mist / Inum combo). */
  ooo_host_model_id: string | null;
};

function defaults(): UserPreferencesPayload {
  return {
    share_data: "share",
    sync_layouts: true,
    status_bar: true,
    auto_hide_editor: false,
    system_notifications: true,
    tray_icon: true,
    completion_sound: false,
    ooo_host_model_id: null,
  };
}

function isShareData(v: unknown): v is UserPreferencesPayload["share_data"] {
  return v === "share" || v === "minimal" || v === "none";
}

function parseHostModelId(v: unknown): string | null | undefined {
  if (v === null) return null;
  if (typeof v !== "string") return undefined;
  const id = v.trim();
  return id || null;
}

function mergePreferences(raw: unknown): UserPreferencesPayload {
  const d = defaults();
  if (!raw || typeof raw !== "object") return d;
  const o = raw as Record<string, unknown>;
  if (isShareData(o.share_data)) d.share_data = o.share_data;
  if (typeof o.sync_layouts === "boolean") d.sync_layouts = o.sync_layouts;
  if (typeof o.status_bar === "boolean") d.status_bar = o.status_bar;
  if (typeof o.auto_hide_editor === "boolean") d.auto_hide_editor = o.auto_hide_editor;
  if (typeof o.system_notifications === "boolean") d.system_notifications = o.system_notifications;
  if (typeof o.tray_icon === "boolean") d.tray_icon = o.tray_icon;
  if (typeof o.completion_sound === "boolean") d.completion_sound = o.completion_sound;
  const hostId = parseHostModelId(o.ooo_host_model_id);
  if (hostId !== undefined) d.ooo_host_model_id = hostId;
  return d;
}

function patchMerge(current: UserPreferencesPayload, patch: unknown): UserPreferencesPayload {
  const base = { ...current };
  if (!patch || typeof patch !== "object") return base;
  const o = patch as Record<string, unknown>;
  if (isShareData(o.share_data)) base.share_data = o.share_data;
  if (typeof o.sync_layouts === "boolean") base.sync_layouts = o.sync_layouts;
  if (typeof o.status_bar === "boolean") base.status_bar = o.status_bar;
  if (typeof o.auto_hide_editor === "boolean") base.auto_hide_editor = o.auto_hide_editor;
  if (typeof o.system_notifications === "boolean") base.system_notifications = o.system_notifications;
  if (typeof o.tray_icon === "boolean") base.tray_icon = o.tray_icon;
  if (typeof o.completion_sound === "boolean") base.completion_sound = o.completion_sound;
  const hostId = parseHostModelId(o.ooo_host_model_id);
  if (hostId !== undefined) base.ooo_host_model_id = hostId;
  return base;
}

function isMissingUserPrefsTable(message: string): boolean {
  return /user_preferences|relation .* does not exist|schema cache|PGRST/i.test(message);
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_preferences")
    .select("preferences")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    const msg = String(error.message || "");
    if (isMissingUserPrefsTable(msg)) {
      return jsonError(request, 503, {
        code: "user_preferences_not_deployed",
        message: "Preferences storage is not deployed yet. Apply latest migration.",
      });
    }
    return jsonError(request, 500, { code: "preferences_read_failed", message: msg });
  }

  const preferences = mergePreferences(data?.preferences);
  return jsonOk(request, { ok: true, preferences });
}

export async function PATCH(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const patch = body.preferences && typeof body.preferences === "object" ? body.preferences : body;

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: readErr } = await supabase
    .from("user_preferences")
    .select("preferences")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readErr) {
    const msg = String(readErr.message || "");
    if (isMissingUserPrefsTable(msg)) {
      return jsonError(request, 503, {
        code: "user_preferences_not_deployed",
        message: "Preferences storage is not deployed yet. Apply latest migration.",
      });
    }
    return jsonError(request, 500, { code: "preferences_read_failed", message: msg });
  }

  const current = mergePreferences(existing?.preferences);
  const next = patchMerge(current, patch);

  const { data: saved, error: writeErr } = await supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: user.id,
        preferences: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id", ignoreDuplicates: false }
    )
    .select("preferences")
    .maybeSingle();

  if (writeErr) {
    const msg = String(writeErr.message || "");
    if (isMissingUserPrefsTable(msg)) {
      return jsonError(request, 503, {
        code: "user_preferences_not_deployed",
        message: "Preferences storage is not deployed yet. Apply latest migration.",
      });
    }
    return jsonError(request, 500, { code: "preferences_write_failed", message: msg });
  }

  const preferences = mergePreferences(saved?.preferences ?? next);
  return jsonOk(request, { ok: true, preferences });
}
