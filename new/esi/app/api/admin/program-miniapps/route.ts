import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  addMiniappGrant,
  listAccessibleMiniapps,
  listMiniappGrants,
  removeMiniappGrant,
} from "@/lib/db/program-miniapp-access";
import { PROGRAM_MINIAPPS, VISIBILITY_COPY } from "@/lib/beta/program-miniapps";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const grants = await listMiniappGrants();
    const accessible = await listAccessibleMiniapps(admin.email);
    return jsonOk(request, {
      miniapps: PROGRAM_MINIAPPS,
      visibility_copy: VISIBILITY_COPY,
      grants,
      accessible,
    });
  } catch (e) {
    return jsonError(request, 500, {
      code: "miniapps_load_failed",
      message: e instanceof Error ? e.message : "Could not load miniapps",
    });
  }
}

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  let body: {
    action?: "grant" | "revoke";
    miniapp_id?: string;
    email?: string;
    note?: string;
    grant_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    if (body.action === "revoke") {
      if (!body.grant_id) {
        return jsonError(request, 400, {
          code: "validation_error",
          message: "grant_id required",
        });
      }
      await removeMiniappGrant(body.grant_id);
      const grants = await listMiniappGrants();
      return jsonOk(request, { ok: true, grants });
    }

    if (!body.miniapp_id || !body.email) {
      return jsonError(request, 400, {
        code: "validation_error",
        message: "miniapp_id and email required",
      });
    }
    const grant = await addMiniappGrant(
      body.miniapp_id,
      body.email,
      admin.id,
      body.note,
    );
    const grants = await listMiniappGrants();
    return jsonOk(request, { grant, grants }, { status: 201 });
  } catch (e) {
    return jsonError(request, 400, {
      code: "miniapp_grant_failed",
      message: e instanceof Error ? e.message : "Grant failed",
    });
  }
}
