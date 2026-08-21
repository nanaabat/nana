import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { deriveSheetClaim } from "@/lib/projects/sheet-claim";

type RouteContext = { params: Promise<{ id: string }> };

const MEMBER = new Set(["owner", "maintainer", "contributor", "reviewer", "viewer"]);

/** In-process claim pulse (studio day). Durable lane claim still comes from sheets. */
const pulse = new Map<string, { actor_id: string; actor_label: string; lane_key: string; at: string }>();

function key(projectId: string, sheetKey: string) {
  return `${projectId}::${sheetKey}`;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const role = await getProjectRole(projectId, user.id);
  if (!MEMBER.has(String(role))) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }

  const claims = [...pulse.entries()]
    .filter(([k]) => k.startsWith(`${projectId}::`))
    .map(([k, v]) => {
      const sheet_key = k.slice(projectId.length + 2);
      return deriveSheetClaim({
        sheet_key,
        claim_actor_id: v.actor_id,
        claim_actor_label: v.actor_label,
        claim_lane: v.lane_key,
        claim_at: v.at,
      });
    });

  return NextResponse.json({ claims });
}

export async function POST(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const role = await getProjectRole(projectId, user.id);
  if (!MEMBER.has(String(role)) || role === "viewer") {
    return NextResponse.json({ error: "Contributors claim sheets" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    sheet_key?: string;
    lane_key?: string;
    actor_label?: string;
    release?: boolean;
  };
  const sheetKey = String(body.sheet_key || "").trim();
  if (!sheetKey) return NextResponse.json({ error: "sheet_key required" }, { status: 400 });

  const k = key(projectId, sheetKey);
  if (body.release) {
    pulse.delete(k);
    return NextResponse.json({ ok: true, claimed: false });
  }

  const lane = String(body.lane_key || "studio").trim() || "studio";
  const row = {
    actor_id: user.id,
    actor_label: String(body.actor_label || user.email || user.id).slice(0, 48),
    lane_key: lane,
    at: new Date().toISOString(),
  };
  pulse.set(k, row);

  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    await admin
      .from("esi_vault_activity")
      .insert({
        project_id: projectId,
        kind: "pinup_opened",
        actor_id: user.id,
        recipient_id: user.id,
        body: `Sheet Claim · ${sheetKey} · ${lane}`,
        pinup_id: null,
      })
      .then(() => undefined)
      .catch(() => undefined);
  }

  return NextResponse.json({
    ok: true,
    claim: deriveSheetClaim({
      sheet_key: sheetKey,
      claim_actor_id: row.actor_id,
      claim_actor_label: row.actor_label,
      claim_lane: row.lane_key,
      claim_at: row.at,
    }),
  });
}
