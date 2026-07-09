import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { listOooMoments, upsertOooMoment } from "@/lib/db/ooo-moments";
import { getVaultLinkByVaultId } from "@/lib/db/ooo-vault-links";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;
  const { searchParams } = new URL(request.url);
  const vaultId = searchParams.get("vault_id")?.trim();
  if (!vaultId) {
    return jsonError(request, 400, { code: "vault_required", message: "vault_id required" });
  }

  const link = await getVaultLinkByVaultId(vaultId);
  if (!link || link.owner_id !== user!.id) {
    return jsonError(request, 403, { code: "forbidden", message: "Vault not linked to your account" });
  }

  const timelineId = searchParams.get("timeline_id")?.trim() || undefined;
  const moments = await listOooMoments(vaultId, timelineId);
  return jsonOk(request, { vault_id: vaultId, esi_project_id: link.esi_project_id, moments });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;
  let body: {
    vault_id?: string;
    record_id?: string;
    timeline_id?: string;
    label?: string;
    actor?: string;
    command?: string;
    branch_label?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const vaultId = body.vault_id?.trim();
  const recordId = body.record_id?.trim();
  if (!vaultId || !recordId) {
    return jsonError(request, 400, {
      code: "invalid_moment",
      message: "vault_id and record_id required",
    });
  }

  const link = await getVaultLinkByVaultId(vaultId);
  if (!link || link.owner_id !== user!.id) {
    return jsonError(request, 403, {
      code: "vault_not_linked",
      message: "Connect in Rhino first — vault must be linked to your Esi project",
    });
  }

  await upsertOooMoment({
    user_id: user!.id,
    vault_id: vaultId,
    record_id: recordId,
    timeline_id: body.timeline_id,
    label: body.label ?? null,
    actor: body.actor ?? null,
    command: body.command ?? null,
    branch_label: body.branch_label ?? null,
  });

  return jsonOk(request, { ok: true, esi_project_url: link.esi_project_url });
}
