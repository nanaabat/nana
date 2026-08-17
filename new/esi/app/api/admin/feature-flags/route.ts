import type { NextRequest } from "next/server";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  addFlagGrant,
  getFeatureFlag,
  listFeatureFlags,
  listFlagGrants,
  removeFlagGrant,
  updateFeatureFlag,
  upsertFeatureFlag,
  type FeatureRing,
  type FeatureTravelStage,
} from "@/lib/db/feature-flags";
import {
  listFeaturePromoteAudit,
  recordReleasePromoteEvent,
  writeFeaturePromoteAudit,
} from "@/lib/db/feature-promote-audit";
import {
  assertPublicRingAllowed,
  planFeaturePromote,
  planFeatureRollback,
} from "@/lib/features/promote";
import { isFeatureReleaseOwner } from "@/lib/features/release-owners";
import { getTryesiPromoteEvidence } from "@/lib/features/tryesi-promote-evidence";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  try {
    const [flags, grants, audit, tryesi] = await Promise.all([
      listFeatureFlags(),
      listFlagGrants(),
      listFeaturePromoteAudit(30),
      getTryesiPromoteEvidence(),
    ]);
    const releaseOwner = isFeatureReleaseOwner(gate.admin.email);
    return jsonOk(request, {
      flags,
      grants,
      audit,
      releaseOwner,
      tryesiEvidence: tryesi.ok,
      tryesiEvidenceDetail: tryesi.detail,
    });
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
  const releaseOwner = isFeatureReleaseOwner(gate.admin.email);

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
      const current = await getFeatureFlag(key);
      if (!current) {
        return jsonError(request, 404, { code: "flag_not_found", message: "Unknown feature key" });
      }
      const nextRing = body.default_ring as FeatureRing | undefined;
      if (nextRing === "public" && current.default_ring !== "public") {
        const tryesi = await getTryesiPromoteEvidence();
        const blocked = assertPublicRingAllowed(current, nextRing, {
          isReleaseOwner: releaseOwner,
          tryesiEvidence: tryesi.ok,
        });
        if (blocked) {
          return jsonError(request, 403, {
            code: "feature_promote_blocked",
            message: blocked.error,
          });
        }
      }
      const flag = await updateFeatureFlag(key, {
        description: body.description != null ? String(body.description) : undefined,
        enabled: body.enabled != null ? Boolean(body.enabled) : undefined,
        default_ring: nextRing,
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

    if (action === "record_tryesi_promote") {
      if (!releaseOwner) {
        return jsonError(request, 403, {
          code: "release_owner_required",
          message:
            "Only Feature release owners (ESI_FEATURE_RELEASE_OWNERS) may record a tryesi Promote stamp.",
        });
      }
      const event = await recordReleasePromoteEvent({
        notedBy: gate.admin.email,
        deploymentUid:
          body.deployment_uid != null ? String(body.deployment_uid) : null,
        note: body.note != null ? String(body.note) : null,
      });
      return jsonOk(request, { ok: true, event });
    }

    if (action === "feature_promote" || action === "feature_rollback") {
      const key = String(body.key ?? "").trim();
      if (!key) {
        return jsonError(request, 400, { code: "key_required", message: "key required" });
      }
      const current = await getFeatureFlag(key);
      if (!current) {
        return jsonError(request, 404, { code: "flag_not_found", message: "Unknown feature key" });
      }

      const tryesi = await getTryesiPromoteEvidence();
      const guards = {
        isReleaseOwner: releaseOwner,
        tryesiEvidence: tryesi.ok,
      };

      const plan =
        action === "feature_promote"
          ? planFeaturePromote(current, guards)
          : planFeatureRollback(current);
      if (!plan.ok) {
        const status =
          /release owners|tryesi\.com Promote stamp|travel reaches on_prod/i.test(
            plan.error,
          )
            ? 403
            : 400;
        return jsonError(request, status, {
          code: "feature_promote_blocked",
          message: plan.error,
        });
      }

      const flag = await updateFeatureFlag(key, plan.patch);
      const note = body.note != null ? String(body.note) : null;
      await writeFeaturePromoteAudit({
        flagKey: key,
        actorEmail: gate.admin.email,
        actorId: gate.admin.id,
        action,
        fromRing: current.default_ring,
        toRing: flag.default_ring,
        fromTravel: current.travel_stage,
        toTravel: flag.travel_stage,
        fromEnabled: current.enabled,
        toEnabled: flag.enabled,
        summary: plan.summary,
        note,
      });
      return jsonOk(request, { ok: true, flag, summary: plan.summary });
    }

    return jsonError(request, 400, { code: "unknown_action", message: "Unknown action" });
  } catch (e) {
    return jsonError(request, 400, {
      code: "flag_update_failed",
      message: e instanceof Error ? e.message : "Flag update failed",
    });
  }
}
