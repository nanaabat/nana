import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { getProjectRole } from "@/lib/db/project-access";
import { syncMomentsToChronicle } from "@/lib/db/ooo-chronicle-bridge";
import { linkVaultToEsiProject } from "@/lib/db/ooo-vault-links";
import { mintOooCoreTokenV2 } from "@/lib/ooo/core-token";
import { listMistVaultGrantsForUser } from "@/lib/ooo/mist-grants";
import { resolveCadStudioUser } from "@/lib/ooo/cad-vault-actor";

export async function POST(request: Request) {
  const actor = await resolveCadStudioUser();
  const user = actor.user;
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
      adoptFromUserId: actor.adoptFromUserId,
      deviceId: actor.deviceId,
    });
    await syncMomentsToChronicle(link.esi_project_id, user!.id).catch(() => 0);
    // Mint after link row exists so Rhino can write tl_main immediately (no stale /session race).
    const vaultGrants = await listMistVaultGrantsForUser(user!.id);
    const core_token = mintOooCoreTokenV2(user!.id, vaultGrants) ?? undefined;
    const membership_role = await getProjectRole(link.esi_project_id, user!.id);
    return jsonOk(request, {
      ...link,
      membership_role,
      ...(core_token ? { core_token } : {}),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "link_failed";
    return jsonError(request, 400, { code: "link_failed", message: msg });
  }
}
