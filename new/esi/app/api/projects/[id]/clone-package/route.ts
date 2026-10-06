import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { buildVaultFirstClonePackage } from "@/lib/db/vault-collaborator-invites";
import type { VaultCollabRole } from "@/lib/db/vault-collaborator-invites";

type RouteContext = { params: Promise<{ id: string }> };

const MEMBER_ROLES = new Set(["owner", "maintainer", "contributor", "reviewer", "viewer"]);

/**
 * Member-only cold-start package (Desk folder + vault paths).
 * Not a history fork. Use POST /fork for a separate vault tip.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const role = await getProjectRole(projectId, user.id);
  if (!MEMBER_ROLES.has(String(role))) {
    return NextResponse.json({ error: "People only. Join this vault to get a clone package." }, { status: 403 });
  }

  try {
    const pkgRole: VaultCollabRole | "owner" =
      role === "owner" ? "owner" : (role as VaultCollabRole);
    const first_clone = await buildVaultFirstClonePackage({
      projectId,
      role: pkgRole,
      userId: user.id,
      email: user.email,
    });
    return NextResponse.json({ first_clone, ...first_clone });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not build clone package" },
      { status: 500 }
    );
  }
}
