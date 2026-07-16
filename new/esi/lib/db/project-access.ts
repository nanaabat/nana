import { createSupabaseServerClient } from "@/lib/db/server";

export type ProjectRole = "owner" | "maintainer" | "reviewer" | "contributor" | "viewer" | "none";

export async function getProjectRole(projectId: string, userId: string): Promise<ProjectRole> {
  const supabase = await createSupabaseServerClient();
  const { data: owner } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", userId)
    .maybeSingle();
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
    throw new Error(msg);
  }
  const role = String(collab?.role || "").trim();
  if (role === "maintainer" || role === "reviewer" || role === "contributor" || role === "viewer") {
    return role;
  }
  return "none";
}

export function canOpenPr(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer" || role === "contributor";
}

export function canReviewPr(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer" || role === "reviewer";
}

export function canMergePr(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer";
}

export function canReadProject(role: ProjectRole): boolean {
  return role !== "none";
}

/** GOS Seal / piece write: owner, maintainer, contributor. */
export function canGosSealVault(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer" || role === "contributor";
}

/** GOS read / materialize: any vault member including viewer/reviewer. */
export function canGosReadVault(role: ProjectRole): boolean {
  return role !== "none";
}

