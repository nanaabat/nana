import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { syncMomentsToChronicle } from "@/lib/db/ooo-chronicle-bridge";
import { linkVaultToEsiProject } from "@/lib/db/ooo-vault-links";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;
  let body: { vault_id?: string; title?: string; fork_parent_vault_id?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const vaultId = body.vault_id?.trim();
  if (!vaultId) {
    return jsonError(request, 400, { code: "vault_required", message: "vault_id required" });
  }

  try {
    const link = await linkVaultToEsiProject(user!, {
      vault_id: vaultId,
      title: body.title,
      fork_parent_vault_id: body.fork_parent_vault_id ?? null,
    });
    await syncMomentsToChronicle(link.esi_project_id, user!.id).catch(() => 0);
    return jsonOk(request, link);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "link_failed";
    return jsonError(request, 400, { code: "link_failed", message: msg });
  }
}
