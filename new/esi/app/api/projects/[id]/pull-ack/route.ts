import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { acknowledgePullClearsGate, derivePullRequired } from "@/lib/projects/pull-first";

type RouteContext = { params: Promise<{ id: string }> };

const MEMBER = new Set(["owner", "maintainer", "contributor", "reviewer", "viewer"]);

/** Per-user pull acks: projectId::userId::sheetKey -> tipId */
const acks = new Map<string, string>();

function ackKey(projectId: string, userId: string, sheetKey: string) {
  return `${projectId}::${userId}::${sheetKey}`;
}

export async function GET(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const role = await getProjectRole(projectId, user.id);
  if (!MEMBER.has(String(role))) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }
  const url = new URL(request.url);
  const sheetKey = String(url.searchParams.get("sheet_key") || "").trim();
  const mainTip = String(url.searchParams.get("main_tip_id") || "").trim() || null;
  if (!sheetKey) return NextResponse.json({ error: "sheet_key required" }, { status: 400 });
  const acked = acks.get(ackKey(projectId, user.id, sheetKey)) || null;
  return NextResponse.json({
    sheet_key: sheetKey,
    acked_tip_id: acked,
    pull_required: derivePullRequired({ main_tip_id: mainTip, acked_tip_id: acked }),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const role = await getProjectRole(projectId, user.id);
  if (!MEMBER.has(String(role))) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    sheet_key?: string;
    tip_id?: string;
    main_tip_id?: string;
  };
  const sheetKey = String(body.sheet_key || "").trim();
  const tipId = String(body.tip_id || body.main_tip_id || "").trim();
  if (!sheetKey || !tipId) {
    return NextResponse.json({ error: "sheet_key and tip_id required" }, { status: 400 });
  }
  acks.set(ackKey(projectId, user.id, sheetKey), tipId);
  return NextResponse.json({
    ok: true,
    pull_required: !acknowledgePullClearsGate({
      main_tip_id: tipId,
      acked_tip_id: tipId,
    }),
  });
}
