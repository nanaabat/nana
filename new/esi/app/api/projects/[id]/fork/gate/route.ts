import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import {
  canUserForkProjectForViewer,
  FORK_PERMISSION_DENIED_MESSAGE,
  loadForkParentProject,
} from "@/lib/db/projects";
import {
  licenseRequiresForkAccept,
  licenseSnapshotFromKey,
} from "@/lib/ooo/fork-package";
import { inspectForkTipReadiness } from "@/lib/ooo/fork-tip-gate";

/** Fork gate preview: license accept + tip CAD readiness (never hollow). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const row = await loadForkParentProject(id);
  if (!row) {
    return NextResponse.json({ error: "Vault not found" }, { status: 404 });
  }

  const role = await getProjectRole(id, user.id);
  const isOwner = row.owner_id === user.id;
  const canFork = await canUserForkProjectForViewer(row, user.id, role);
  if (!canFork) {
    return NextResponse.json(
      { error: FORK_PERMISSION_DENIED_MESSAGE },
      { status: 403 },
    );
  }

  const foreign = !isOwner;
  const requiresAccept = foreign && licenseRequiresForkAccept(row.license);
  const snap = licenseSnapshotFromKey(row.license);
  const tip = await inspectForkTipReadiness(id);

  return NextResponse.json({
    project_id: row.id,
    title: row.title,
    license: row.license,
    license_title: snap?.title ?? null,
    is_foreign: foreign,
    license_requires_accept: requiresAccept,
    can_fork: tip.mode !== "blocked",
    tip_ready: tip.tip_ready,
    tip_mode: tip.mode,
    tip_state_id: tip.tip_state_id,
    tip_filename: tip.tip_filename,
    has_ooo_link: tip.has_ooo_link,
    open_exact_hint: tip.open_exact_hint,
  });
}
