import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfileByHandleAny } from "@/lib/db/profiles";
import {
  getViewerEdgeState,
  setSocialEdge,
} from "@/lib/db/social-edges";
import { isSocialEdgeType } from "@/lib/social/relationship-types";

/** Set or clear a directed social edge (following / friend / hater / lover). */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to continue" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const handle = typeof body.handle === "string" ? body.handle.trim() : "";
  const edgeTypeRaw = typeof body.edgeType === "string" ? body.edgeType.trim() : "";
  const on = body.on === true || body.on === false ? body.on : null;

  if (!handle || !isSocialEdgeType(edgeTypeRaw) || on == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need handle, edgeType (following|friend|hater|lover), and on (boolean)",
    });
  }

  try {
    const target = await getProfileByHandleAny(handle);
    if (!target) {
      return jsonError(request, 404, { code: "not_found", message: "Profile not found" });
    }
    if (target.user_id === user.id) {
      return jsonError(request, 400, {
        code: "self_edge",
        message: "Cannot set a relationship to yourself",
      });
    }

    await setSocialEdge({
      fromUserId: user.id,
      toUserId: target.user_id,
      edgeType: edgeTypeRaw,
      on,
    });

    const state = await getViewerEdgeState(user.id, target.user_id);
    return jsonOk(request, {
      handle: target.handle,
      edgeType: edgeTypeRaw,
      on,
      following: state.following,
      stance: state.stance,
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "social_edge_failed",
      message: e instanceof Error ? e.message : "Could not update relationship",
    });
  }
}

/** Read viewer's edges toward a handle. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const url = new URL(request.url);
  const handle = (url.searchParams.get("handle") ?? "").trim();
  if (!handle) {
    return jsonError(request, 400, { code: "handle_required", message: "Handle required" });
  }

  try {
    const target = await getProfileByHandleAny(handle);
    if (!target) {
      return jsonError(request, 404, { code: "not_found", message: "Profile not found" });
    }
    const state = await getViewerEdgeState(user.id, target.user_id);
    return jsonOk(request, {
      handle: target.handle,
      following: state.following,
      stance: state.stance,
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "social_edge_failed",
      message: e instanceof Error ? e.message : "Could not load relationship",
    });
  }
}
