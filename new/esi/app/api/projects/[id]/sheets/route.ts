import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectForMember } from "@/lib/db/projects";
import { canGosSealVault, canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listPinups } from "@/lib/db/pinups";
import { ensureVaultSheet } from "@/lib/db/vault-sheets";
import { listVaultThreads } from "@/lib/db/vault-threads";
import { listVaultSheetsForProject } from "@/lib/projects/list-vault-sheets";
import { parseSheetThreadInput } from "@/lib/vault/sheet-thread";
import { getCanonicalVaultId } from "@/lib/vault/resolve-vault-id";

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
    const [summary, pinups, canonicalVaultId, threads] = await Promise.all([
      listVaultSheetsForProject({
        projectId,
        userId: user.id,
        title: project.title,
        slug: project.slug,
      }),
      listPinups(projectId, user.id).catch(() => []),
      getCanonicalVaultId(projectId).catch(() => null),
      listVaultThreads(projectId).catch(() => []),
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
      vault_id: canonicalVaultId ?? summary.ooo_vault_id ?? null,
      ooo_vault_id: summary.ooo_vault_id ?? canonicalVaultId ?? null,
      project_id: projectId,
      threads,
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

/** Register or bind a Sheet (Echo Knife / new file). Thread is optional. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canGosSealVault(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const sheetKey = String(body.sheet_key || body.filename || "").trim();
  if (!sheetKey) {
    return NextResponse.json({ error: "sheet_key required" }, { status: 400 });
  }

  const thread = parseSheetThreadInput(body);

  try {
    const sheet = await ensureVaultSheet({
      projectId,
      sheetKey,
      actorUserId: user.id,
      actor: user,
      thread,
    });
    return NextResponse.json({ ok: true, sheet, thread_attached: thread.attach });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to register sheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
