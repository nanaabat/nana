/**
 * Mist vault grants for Core v2 tokens + session payload.
 * See docs/mist-beta-entitlements.md and ooo/docs/decisions/013-mist-collaboration.md
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  MIST_LIVE_MUTATORS_MAX,
  planLimits,
} from "@/lib/constants/plans";
import type { MistVaultRole, VaultGrant } from "@/lib/ooo/core-token";
import type { PlanSlug } from "@/types/user";

export type MistSessionInfo = {
  max_collaborators: number;
  live_mutators_max: number;
  live_enabled: boolean;
  vault_grants: VaultGrant[];
};

/** Rhino System.Text.Json deserializes mist caps as Int32 - never emit > 2^31-1. */
const MIST_INT32_MAX = 2147483647;

/** Clamp plan limits for Echo / Desk JSON consumers (staff uses MAX_SAFE_INTEGER). */
export function mistJsonInt32(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(Math.floor(n), MIST_INT32_MAX);
}

const COLLAB_ROLES = new Set<MistVaultRole>([
  "maintainer",
  "reviewer",
  "contributor",
  "viewer",
]);

function asCollabRole(raw: string): MistVaultRole | null {
  const role = raw.trim() as MistVaultRole;
  return COLLAB_ROLES.has(role) ? role : null;
}

/**
 * Collect vault_id → Mist role for owned links + project_collaborators.
 * Owner wins if the user appears in both (should not happen for own project).
 */
export async function listMistVaultGrantsForUser(userId: string): Promise<VaultGrant[]> {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? supabase;

  const byVault = new Map<string, MistVaultRole>();

  const { data: owned, error: ownedErr } = await client
    .from("ooo_vault_links")
    .select("vault_id")
    .eq("owner_id", userId);
  if (ownedErr) {
    const msg = String(ownedErr.message || "");
    if (!/ooo_vault_links|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw new Error(msg);
    }
  } else {
    for (const row of owned ?? []) {
      const vaultId = String(row.vault_id || "").trim();
      if (vaultId) byVault.set(vaultId, "owner");
    }
  }

  const { data: collabRows, error: collabErr } = await client
    .from("project_collaborators")
    .select("role, project_id")
    .eq("user_id", userId);
  if (collabErr) {
    const msg = String(collabErr.message || "");
    if (/project_collaborators|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      return [...byVault.entries()].map(([vault_id, role]) => ({ vault_id, role }));
    }
    throw new Error(msg);
  }

  const projectIds = [
    ...new Set(
      (collabRows ?? [])
        .map((r) => String(r.project_id || "").trim())
        .filter(Boolean)
    ),
  ];
  if (projectIds.length === 0) {
    return [...byVault.entries()].map(([vault_id, role]) => ({ vault_id, role }));
  }

  const roleByProject = new Map<string, MistVaultRole>();
  for (const row of collabRows ?? []) {
    const pid = String(row.project_id || "").trim();
    const role = asCollabRole(String(row.role || ""));
    if (pid && role) roleByProject.set(pid, role);
  }

  const { data: links, error: linksErr } = await client
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id")
    .in("esi_project_id", projectIds);
  if (linksErr) {
    const msg = String(linksErr.message || "");
    if (!/ooo_vault_links|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw new Error(msg);
    }
  } else {
    for (const row of links ?? []) {
      const vaultId = String(row.vault_id || "").trim();
      const projectId = String(row.esi_project_id || "").trim();
      const role = roleByProject.get(projectId);
      if (!vaultId || !role) continue;
      if (!byVault.has(vaultId)) byVault.set(vaultId, role);
    }
  }

  return [...byVault.entries()].map(([vault_id, role]) => ({ vault_id, role }));
}

export function buildMistSessionInfo(
  plan: PlanSlug,
  grants: VaultGrant[],
  opts?: { liveEnabled?: boolean }
): MistSessionInfo {
  return {
    max_collaborators: mistJsonInt32(planLimits[plan].maxCollaborators),
    live_mutators_max: mistJsonInt32(MIST_LIVE_MUTATORS_MAX),
    live_enabled: Boolean(opts?.liveEnabled),
    vault_grants: grants,
  };
}

export function collaboratorCapMessage(plan: PlanSlug): string {
  if (plan === "staff") {
    return "Staff plan allows unlimited vault collaborators.";
  }
  const max = planLimits[plan].maxCollaborators;
  if (max <= 0) {
    return "Your plan does not include vault collaborators. Upgrade to invite teammates.";
  }
  return `This vault already has ${max} collaborators (plan limit). Remove someone before inviting another.`;
}
