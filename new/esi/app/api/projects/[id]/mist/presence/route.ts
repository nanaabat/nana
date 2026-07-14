import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { env } from "@/config/env";
import { mintOooCoreTokenV2 } from "@/lib/ooo/core-token";
import { listMistVaultGrantsForUser } from "@/lib/ooo/mist-grants";

/**
 * Desk / web observe: presence peers for a vault (no mesh bytes).
 * Proxies Core GET /v1/projects/{vault}/presence with Mist v2 token.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const link = await getVaultLinkByProjectId(projectId);
  if (!link) {
    return NextResponse.json({ error: "Vault not linked" }, { status: 404 });
  }

  const coreUrl = (env.ESI_OOO_CORE_URL?.trim() || env.NEXT_PUBLIC_ESI_OOO_CORE_URL?.trim() || "")
    .replace(/\/+$/, "");
  if (!coreUrl) {
    return NextResponse.json({ error: "Hosted Core URL missing" }, { status: 503 });
  }

  const grants = await listMistVaultGrantsForUser(user.id);
  const token = mintOooCoreTokenV2(user.id, grants);
  if (!token) {
    return NextResponse.json({ error: "Core auth not configured" }, { status: 503 });
  }

  const resp = await fetch(`${coreUrl}/v1/projects/${encodeURIComponent(link.vault_id)}/presence`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return NextResponse.json(
      { error: typeof body?.error === "string" ? body.error : "presence_failed" },
      { status: resp.status }
    );
  }

  return NextResponse.json({
    ok: true,
    vault_id: link.vault_id,
    peers: body.peers ?? [],
  });
}
