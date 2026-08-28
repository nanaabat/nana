import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectForMember } from "@/lib/db/projects";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listPinups } from "@/lib/db/pinups";
import { listVaultSheetsForProject } from "@/lib/projects/list-vault-sheets";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Vault not found" }, { status: 404 });

  const project = await getProjectForMember(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Vault not found" }, { status: 404 });

  try {
    const [summary, pinups] = await Promise.all([
      listVaultSheetsForProject({
        projectId,
        userId: user.id,
        title: project.title,
        slug: project.slug,
      }),
      listPinups(projectId, user.id).catch(() => []),
    ]);
    const sheets = summary.sheets.map((row) => ({
      ...row,
      open_pinups: pinups.filter(
        (p) =>
          p.sheet_key === row.sheet_key &&
          (p.status === "open" || p.status === "changes_requested" || p.status === "approved"),
      ).length,
    }));
    return NextResponse.json({
      ok: true,
      role,
      sheets,
      sheet_count: sheets.length,
      gos_moment_count: summary.gos_moment_count,
      chronicle_frame_count: summary.chronicle_frame_count,
      has_history: summary.has_history,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to list sheets";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
