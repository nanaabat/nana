/**
 * Vault follow graph (person → project).
 * Do not conflate with II.I / Line person graph in esi_social_edges.
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_vault_follows|does not exist|schema cache|relation/i.test(message);
}

export type VaultFollowCounts = {
  /** Distinct people following any of this owner's vaults. */
  followers: number;
  /** Distinct vaults this user follows. */
  following: number;
};

export function emptyVaultFollowCounts(): VaultFollowCounts {
  return { followers: 0, following: 0 };
}

/** Followers of vaults owned by `ownerUserId`; following = vaults that user follows. */
export async function getVaultFollowCountsForOwner(ownerUserId: string): Promise<VaultFollowCounts> {
  const empty = emptyVaultFollowCounts();
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !ownerUserId) return empty;

  try {
    const { data: owned, error: ownedErr } = await admin
      .from("projects")
      .select("id")
      .eq("owner_id", ownerUserId);
    if (ownedErr) {
      if (missing(ownedErr.message)) return empty;
      throw new Error(ownedErr.message);
    }
    const projectIds = (owned ?? []).map((r) => String(r.id)).filter(Boolean);

    const [followingRes, followerRows] = await Promise.all([
      admin
        .from("esi_vault_follows")
        .select("project_id", { count: "exact", head: true })
        .eq("follower_user_id", ownerUserId),
      projectIds.length === 0
        ? Promise.resolve({ data: [] as { follower_user_id: string }[], error: null })
        : admin.from("esi_vault_follows").select("follower_user_id").in("project_id", projectIds),
    ]);

    if (followingRes.error) {
      if (missing(followingRes.error.message)) return empty;
      throw new Error(followingRes.error.message);
    }
    if (followerRows.error) {
      if (missing(followerRows.error.message)) return empty;
      throw new Error(followerRows.error.message);
    }

    const followerIds = new Set((followerRows.data ?? []).map((r) => String(r.follower_user_id)));

    return {
      followers: followerIds.size,
      following: followingRes.count ?? 0,
    };
  } catch (err) {
    if (err instanceof Error && missing(err.message)) return empty;
    throw err;
  }
}

export async function setVaultFollow(opts: {
  projectId: string;
  followerUserId: string;
  on: boolean;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (!opts.on) {
    const { error } = await admin
      .from("esi_vault_follows")
      .delete()
      .eq("project_id", opts.projectId)
      .eq("follower_user_id", opts.followerUserId);
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }

  const { error } = await admin.from("esi_vault_follows").upsert(
    {
      project_id: opts.projectId,
      follower_user_id: opts.followerUserId,
    },
    { onConflict: "project_id,follower_user_id" },
  );
  if (error && !missing(error.message)) throw new Error(error.message);
}
