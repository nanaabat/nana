import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { env } from "@/config/env";
import { mintOooCoreTokenV2 } from "@/lib/ooo/core-token";
import { oooCoreRequestHeaders, readOooCoreError } from "@/lib/ooo/core-fetch";
import { listMistVaultGrantsForUser } from "@/lib/ooo/mist-grants";
import { getOrCreateRequestId, jsonError } from "@/lib/api/http-error";

/**
 * Desk / web observe: presence peers for a vault (no mesh bytes).
 * Proxies Core GET /v1/projects/{vault}/presence with Mist v2 token.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") {
    return jsonError(request, 404, { code: "project_not_found", message: "Project not found" });
  }

  const link = await getVaultLinkByProjectId(projectId);
  if (!link) {
    return jsonError(request, 404, { code: "vault_not_linked", message: "Vault not linked" });
  }

  const coreUrl = (env.ESI_OOO_CORE_URL?.trim() || env.NEXT_PUBLIC_ESI_OOO_CORE_URL?.trim() || "")
    .replace(/\/+$/, "");
  if (!coreUrl) {
    return jsonError(request, 503, {
      code: "core_url_missing",
      message: "Hosted Core URL missing",
    });
  }

  const grants = await listMistVaultGrantsForUser(user.id);
  const token = mintOooCoreTokenV2(user.id, grants);
  if (!token) {
    return jsonError(request, 503, {
      code: "core_auth_missing",
      message: "Core auth not configured",
    });
  }

  const requestId = getOrCreateRequestId(request);
  const resp = await fetch(`${coreUrl}/v1/projects/${encodeURIComponent(link.vault_id)}/presence`, {
    headers: oooCoreRequestHeaders({
      bearerToken: token,
      contentType: null,
      requestId,
    }),
    cache: "no-store",
  });
  if (!resp.ok) {
    const coreErr = await readOooCoreError(resp);
    return jsonError(request, resp.status, {
      code: (coreErr.code || "presence_failed").toLowerCase(),
      message: coreErr.error || "presence_failed",
    });
  }
  const body = (await resp.json().catch(() => ({}))) as { peers?: unknown };

  return NextResponse.json(
    {
      ok: true,
      vault_id: link.vault_id,
      peers: body.peers ?? [],
      request_id: requestId,
    },
    { headers: { "X-Request-Id": requestId } }
  );
}
