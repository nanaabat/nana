/**
 * Resolve vault bind for a tip/state download (fork child or tip-linked vault).
 * Server-only (uses vault links + projects).
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import {
  buildVaultBindPayload,
  isCoreStyleVaultId,
  type VaultBindPayload,
} from "@/lib/ooo/vault-bind";
import type { ForkPackage } from "@/lib/ooo/fork-package";
import { getProjectRole } from "@/lib/db/project-access";
import {
  actorHandleFromIdentity,
  resolveWriteLane,
} from "@/lib/ooo/doud-collab-branch";

export async function resolveVaultBindForProject(
  projectId: string,
  opts?: {
    userId?: string | null;
    email?: string | null;
    sheetKey?: string | null;
    actorHandle?: string | null;
    /** Known role from getProjectForMember; used when getProjectRole is empty. */
    membershipRole?: string | null;
  },
): Promise<VaultBindPayload | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const link = await getVaultLinkByProjectId(projectId).catch(() => null);
  const { data: project } = await admin
    .from("projects")
    .select("id, fork_parent_id, fork_package")
    .eq("id", projectId)
    .maybeSingle();
  if (!project?.id) return null;

  const pkg =
    project.fork_package != null && typeof project.fork_package === "object"
      ? (project.fork_package as ForkPackage)
      : null;

  let vaultId =
    (pkg?.child_vault_id || "").trim() ||
    (link?.vault_id || "").trim() ||
    "";

  // Prefer Core-style ids; ignore Esi UUID leftovers from older web forks.
  if (vaultId && !isCoreStyleVaultId(vaultId) && pkg?.child_vault_id) {
    vaultId = String(pkg.child_vault_id).trim();
  }
  if (!vaultId || !isCoreStyleVaultId(vaultId)) {
    // Still allow bind when link has a Core id.
    if (link?.vault_id && isCoreStyleVaultId(link.vault_id)) {
      vaultId = link.vault_id.trim();
    } else {
      return null;
    }
  }

  const forkRebind = Boolean(project.fork_parent_id || pkg?.vault_anchor?.fork_rebind);

  let membershipRole: string | null = null;
  let workingBranch: string | null = "main";
  let timelineId: string | null = "tl_main";
  const handle = actorHandleFromIdentity({
    actorHandle: opts?.actorHandle,
    email: opts?.email,
    userId: opts?.userId,
  });
  if (opts?.userId) {
    membershipRole = await getProjectRole(projectId, opts.userId).catch(() => null);
    if (!membershipRole) membershipRole = opts.membershipRole ?? null;
    if (!membershipRole && link?.owner_id === opts.userId) membershipRole = "owner";
    else if (!membershipRole && link?.owner_id && link.owner_id !== opts.userId) {
      // Person-to-person share: never stamp the invitee as owner of someone else's vault.
      membershipRole = "contributor";
    }
    const lane = resolveWriteLane({
      role: membershipRole,
      userId: opts.userId,
      actorHandle: handle,
      email: opts.email,
    });
    workingBranch = lane.branchName;
    timelineId = lane.timelineId;
  }

  return buildVaultBindPayload({
    vaultId,
    esiProjectId: projectId,
    oooEndpoint:
      typeof pkg?.vault_anchor?.ooo_endpoint === "string"
        ? String(pkg.vault_anchor.ooo_endpoint)
        : null,
    forkRebind,
    tipRecordId: pkg?.tip_record_id ?? null,
    hostTool: pkg?.host_tool ?? null,
    sheetKey: opts?.sheetKey ?? null,
    membershipRole,
    workingBranch,
    timelineId,
    actorHandle: handle,
  });
}
