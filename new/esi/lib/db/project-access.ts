import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ProjectRole } from "@/lib/db/project-access-types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type { ProjectRole } from "@/lib/db/project-access-types";
export {
  canChangeVaultSettings,
  canCritiquePinup,
  canDeleteVault,
  canGosReadVault,
  canGosSealVault,
  canManageCollaborators,
  canMergePr,
  canOpenPr,
  canReadProject,
  canReviewPr,
  canUseVaultChat,
  partitionVaultMembership,
} from "@/lib/projects/vault-membership";

function isJwtOrRlsNoise(msg: string): boolean {
  return /jwt|invalid token|JWS|signature|not authorized|permission denied|PGRST301|401/i.test(
    msg,
  );
}

async function roleFromClient(
  supabase: SupabaseClient,
  projectId: string,
  userId: string,
): Promise<ProjectRole | "error"> {
  const { data: owner, error: ownerErr } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", userId)
    .maybeSingle();
  if (ownerErr) {
    const msg = String(ownerErr.message || "");
    if (/projects|relation .* does not exist|schema cache|PGRST/i.test(msg)) return "none";
    if (isJwtOrRlsNoise(msg)) return "error";
    throw new Error(msg);
  }
  if (owner?.id) return "owner";

  const { data: collab, error } = await supabase
    .from("project_collaborators")
    .select("role")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    const msg = String(error.message || "");
    if (/project_collaborators|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      return "none";
    }
    if (isJwtOrRlsNoise(msg)) return "error";
    throw new Error(msg);
  }
  const role = String(collab?.role || "").trim();
  if (role === "maintainer" || role === "reviewer" || role === "contributor" || role === "viewer") {
    return role;
  }
  return "none";
}

/**
 * Vault role for an already-authenticated user id.
 * Prefer service role: CAD Bearer tokens are AWS GoTrue HMAC tickets and often
 * fail PostgREST/Storage RLS when used as a Supabase Auth JWT (→ false 500s on
 * tip CAD presign + viewport attach).
 */
export async function getProjectRole(projectId: string, userId: string): Promise<ProjectRole> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const role = await roleFromClient(admin, projectId, userId);
    if (role !== "error") return role;
  }

  const supabase = await createSupabaseServerClient();
  const role = await roleFromClient(supabase, projectId, userId);
  if (role === "error") return "none";
  return role;
}
