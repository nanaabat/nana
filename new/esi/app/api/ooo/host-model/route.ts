import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import {
  buildHostModelsForUser,
  pickDefaultHostModelId,
  resolveActiveHostModel,
} from "@/lib/ooo/host-models";
import {
  OOO_HOST_MODEL_COOKIE,
  hostModelCookieOptions,
  resolvePreferredHostModelId,
  saveHostModelIdToUserPreferences,
} from "@/lib/ooo/host-model-pref";
import { buildOooVersionBundle } from "@/lib/ooo/product-model-versions";

export const runtime = "nodejs";

/**
 * Read + resolve active OOO host model for this user/session.
 * Preference: header → server user pref → cookie → default entitled.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const entitlements = await getEffectiveOOOEntitlements(user?.id ?? null);
  const host_models = buildHostModelsForUser(entitlements);
  const preferred = await resolvePreferredHostModelId(request, user?.id ?? null);
  const active = resolveActiveHostModel(host_models, preferred);

  return jsonOk(request, {
    host_models,
    active_host_model_id: active.id,
    default_host_model_id: pickDefaultHostModelId(host_models),
    capabilities: active.capabilities,
    usage_limit: active.usage_limit,
    versions: buildOooVersionBundle(),
  });
}

/**
 * Persist preferred host model for the signed-in account
 * (`user_preferences.preferences.ooo_host_model_id`) + cookie mirror.
 * CAD clients also write ~/.esi/host-model.json locally.
 */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let body: { model_id?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const modelId = String(body.model_id ?? "").trim();
  if (!modelId) {
    return jsonError(request, 400, { code: "model_id_required", message: "model_id required" });
  }

  const entitlements = await getEffectiveOOOEntitlements(user?.id ?? null);
  const host_models = buildHostModelsForUser(entitlements);
  const active = resolveActiveHostModel(host_models, modelId);
  if (!active.entitled || active.id !== modelId) {
    return jsonError(request, 403, {
      code: "model_not_entitled",
      message: `Model '${modelId}' is not available on this account.`,
    });
  }

  if (user?.id) {
    const saved = await saveHostModelIdToUserPreferences(user.id, active.id);
    if (!saved.ok) {
      // Cookie still set below so this browser keeps working if prefs table is missing.
      console.warn("[ooo host-model] user_preferences write failed:", saved.message);
    }
  }

  const res = NextResponse.json({
    ok: true,
    active_host_model_id: active.id,
    capabilities: active.capabilities,
    usage_limit: active.usage_limit,
    label: active.label,
    tag: active.tag,
  });
  res.cookies.set(OOO_HOST_MODEL_COOKIE, active.id, hostModelCookieOptions());
  return res;
}
