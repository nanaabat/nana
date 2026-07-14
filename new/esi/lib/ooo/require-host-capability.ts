/**
 * Resolve active host-model capabilities for a request and gate product APIs.
 * Preference order matches session: header → cookie → default entitled model.
 */

import type { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import {
  buildHostModelsForUser,
  resolveActiveHostModel,
  type OooHostModel,
} from "@/lib/ooo/host-models";
import {
  hostModelIdFromCookie,
  hostModelIdFromRequest,
} from "@/lib/ooo/host-model-pref";
import type { OooCapabilities } from "@/lib/ooo/product-capabilities";

export type HostCapabilityKey = keyof OooCapabilities;

export async function resolveRequestActiveHostModel(
  request: Request,
  userId: string | null,
): Promise<OooHostModel> {
  const entitlements = await getEffectiveOOOEntitlements(userId);
  const hostModels = buildHostModelsForUser(entitlements);
  const preferred =
    hostModelIdFromRequest(request) ?? (await hostModelIdFromCookie()) ?? null;
  return resolveActiveHostModel(hostModels, preferred);
}

/** Returns an error response when the active host model lacks the capability. */
export async function requireHostCapability(
  request: Request,
  userId: string | null,
  key: HostCapabilityKey,
): Promise<{ ok: true; active: OooHostModel } | { ok: false; response: NextResponse }> {
  const active = await resolveRequestActiveHostModel(request, userId);
  if (!active.capabilities[key]) {
    return {
      ok: false,
      response: jsonError(request, 403, {
        code: "host_capability_required",
        message: `Active OOO model '${active.id}' does not include ${key}. Switch host model (desk, web, or CAD) and retry.`,
        details: {
          active_host_model_id: active.id,
          capability: key,
        },
      }),
    };
  }
  return { ok: true, active };
}
