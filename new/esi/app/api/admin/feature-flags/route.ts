import type { NextRequest } from "next/server";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  addFlagGrant,
  listFeatureFlags,
  listFlagGrants,
  removeFlagGrant,
  updateFeatureFlag,
  upsertFeatureFlag,
  type FeatureRing,
  type FeatureTravelStage,
} from "@/lib/db/feature-flags";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  try {
    const flags = await listFeatureFlags();
    const grants = await listFlagGrants();
    return jsonOk(request, { flags, grants });
  } catch (e) {
    return jsonError(request, 500, {
      code: "flags_load_failed",
      message: e instanceof Error ? e.message : "Failed to load flags",
    });
  }
}

export async function POST(request: NextRequest) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = String(body.action ?? "");

  try {
    if (action === "upsert") {
      const flag = await upsertFeatureFlag({
        key: String(body.key ?? ""),
        description: body.description != null ? String(body.description) : undefined,
        enabled: body.enabled != null ? Boolean(body.enabled) : undefined,
        default_ring: body.default_ring as FeatureRing | undefined,
        continents: Array.isArray(body.continents)
          ? body.continents.map(String)
          : undefined,
        countries: Array.isArray(body.countries) ? body.countries.map(String) : undefined,
      });
      return jsonOk(request, { ok: true, flag });
    }

    if (action === "update") {
      const key = String(body.key ?? "");
      if (!key) {
        return jsonError(request, 400, { code: "key_required", message: "key required" });
      }
      const flag = await updateFeatureFlag(key, {
        description: body.description != null ? String(body.description) : undefined,
        enabled: body.enabled != null ? Boolean(body.enabled) : undefined,
        default_ring: body.default_ring as FeatureRing | undefined,
        continents: Array.isArray(body.continents)
          ? body.continents.map(String)
          : undefined,
        countries: Array.isArray(body.countries) ? body.countries.map(String) : undefined,
        travel_stage: body.travel_stage as FeatureTravelStage | undefined,
      });
      return jsonOk(request, { ok: true, flag });
    }

    if (action === "grant") {
      const grant = await addFlagGrant(
        String(body.key ?? ""),
        String(body.email ?? ""),
        gate.admin.id,
        body.note != null ? String(body.note) : null,
      );
      return jsonOk(request, { ok: true, grant });
    }

    if (action === "revoke") {
      await removeFlagGrant(String(body.grant_id ?? ""));
      return jsonOk(request, { ok: true });
    }

    return jsonError(request, 400, { code: "unknown_action", message: "Unknown action" });
  } catch (e) {
    return jsonError(request, 400, {
      code: "flag_update_failed",
      message: e instanceof Error ? e.message : "Flag update failed",
    });
  }
}
