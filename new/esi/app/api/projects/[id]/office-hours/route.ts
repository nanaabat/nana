import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  canCritiquePinup,
  canMergePr,
  canOpenPr,
  canReadProject,
  getProjectRole,
} from "@/lib/db/project-access";
import { createPinup, listPinups } from "@/lib/db/pinups";
import { isFeatureEnabled } from "@/lib/features/flags";
import {
  boardSummaryLine,
  partitionOfficeHoursBoard,
  pinupFolders,
} from "@/lib/projects/office-hours-board";
import { VAULT_PROCESS_COPY } from "@/lib/projects/vault-process";

/**
 * Product board: Office Hours (open) + Pinup (folded progress).
 * Storage remains pull_requests via listPinups.
 */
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
    const ring = await isFeatureEnabled("vault_pinups", { userId: user.id, email: user.email });
    const enabled = ring.allowed || ring.reason === "unknown_flag";
    const rows = enabled ? await listPinups(projectId, user.id) : [];
    const board = partitionOfficeHoursBoard(
      rows.map((r) => ({
        id: r.id,
        title: r.title,
        status: r.status,
        sheet_key: r.sheet_key,
        source_lane_key: r.source_lane_key,
        created_by: r.created_by,
        updated_at: r.updated_at,
        created_at: r.created_at,
      }))
    );
    return NextResponse.json({
      ok: true,
      role,
      process: VAULT_PROCESS_COPY,
      summary: boardSummaryLine({
        officeHoursCount: board.office_hours.length,
        pinupCount: board.pinup.length,
      }),
      office_hours: board.office_hours,
      pinup: board.pinup,
      pinup_folders: pinupFolders(board.pinup),
      closed: board.closed,
      /** Compat: same open rows under old key */
      pinups: rows,
      can_open: canOpenPr(role),
      can_critique: canCritiquePinup(role),
      can_fold: canMergePr(role),
      office_hours_enabled: enabled,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load Office Hours board";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    sheet_key?: string;
    source_moment_id?: string;
    title?: string;
    note?: string;
  };
  try {
    const session = await createPinup(user, {
      projectId,
      sheetKey: String(body.sheet_key || ""),
      sourceMomentId: String(body.source_moment_id || ""),
      title: String(body.title || ""),
      note: body.note || null,
    });
    return NextResponse.json(
      { ok: true, office_hours: session, pinup: session },
      { status: 201 }
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to open Office Hours";
    const status = /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
