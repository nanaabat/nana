import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getGosHeadMoment, getGosMomentById } from "@/lib/gos/moment-store";
import { GOS_LANE_MAIN } from "@/lib/gos/types";
import { assertPracticeFold } from "@/lib/projects/office-hours-board";
import { parsePinupDescription, pinupIsStale } from "@/lib/projects/pinup";

/**
 * Practice Fold (branch / thinking): dry-run Fold gates for Contributors and Owner.
 * Does not merge or change main. Real Fold remains POST .../fold.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string; pinupId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, pinupId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Vault not found" }, { status: 404 });

  try {
    const supabase = await createSupabaseServerClient();
    const { data: row, error } = await supabase
      .from("pull_requests")
      .select("*")
      .eq("id", pinupId)
      .eq("project_id", projectId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return NextResponse.json({ error: "Office Hours not found" }, { status: 404 });

    const meta = parsePinupDescription(String(row.description || ""));
    const sheetKey = meta?.sheet_key || null;
    const sourceMomentId = meta?.source_moment_id || null;
    let sourceSheetKey: string | null = null;
    if (sourceMomentId) {
      const moment = await getGosMomentById({ momentId: sourceMomentId, vaultId: projectId }).catch(
        () => null
      );
      sourceSheetKey = moment?.sheet_key ?? null;
    }

    let staleMain = false;
    if (sheetKey && meta?.target_moment_id) {
      const head = await getGosHeadMoment({
        vaultId: projectId,
        sheetKey,
        laneKey: meta.target_lane_key || GOS_LANE_MAIN,
      }).catch(() => null);
      staleMain = pinupIsStale({
        target_moment_id: meta.target_moment_id,
        current_main_moment_id: head?.id ?? null,
      });
    }

    const { data: checkRows } = await supabase
      .from("pull_request_checks")
      .select("check_name, status, severity, summary")
      .eq("pull_request_id", pinupId);
    const checks = (checkRows || []).map((c) => ({
      check_name: String((c as { check_name?: string }).check_name || ""),
      status: String((c as { status?: string }).status || ""),
      severity: String((c as { severity?: string }).severity || ""),
      summary: String((c as { summary?: string }).summary || ""),
    }));

    const result = assertPracticeFold({
      role,
      status: String(row.status || "open"),
      sheetKey,
      sourceMomentId,
      sourceSheetKey,
      staleMain,
      checks,
    });

    return NextResponse.json({
      ok: result.ok,
      practice: true,
      can_commit: result.can_commit,
      needs_host: result.needs_host,
      blocked_reason: result.blocked_reason,
      message: result.message,
      role,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Practice Fold failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
