import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listGosMoments } from "@/lib/gos/moment-store";
import { listPinups } from "@/lib/db/pinups";
import { summarizeVaultSheets } from "@/lib/projects/vault-sheets";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Vault not found" }, { status: 404 });
  try {
    const [moments, pinups] = await Promise.all([
      listGosMoments({ vaultId: projectId, limit: 200 }),
      listPinups(projectId, user.id).catch(() => []),
    ]);
    const sheets = summarizeVaultSheets(moments).map((row) => ({
      ...row,
      open_pinups: pinups.filter(
        (p) => p.sheet_key === row.sheet_key && (p.status === "open" || p.status === "changes_requested" || p.status === "approved")
      ).length,
    }));
    return NextResponse.json({ ok: true, role, sheets, sheet_count: sheets.length });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to list sheets";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
