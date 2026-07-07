import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const url = new URL(request.url);
  const rawIds = String(url.searchParams.get("event_ids") || "").trim();
  const eventIds = rawIds
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 200);
  if (!eventIds.length) return NextResponse.json({ ok: true, summaries: {} });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_event_assessments")
    .select("event_id, concern_class, sentiment")
    .eq("project_id", projectId)
    .in("event_id", eventIds);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const summaries: Record<string, { total: number; concern: Record<string, number>; sentiment: Record<string, number> }> = {};
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const eventId = String(row.event_id || "");
    if (!eventId) continue;
    if (!summaries[eventId]) {
      summaries[eventId] = { total: 0, concern: {}, sentiment: {} };
    }
    const concern = String(row.concern_class || "other");
    const sentiment = String(row.sentiment || "neutral");
    summaries[eventId].total += 1;
    summaries[eventId].concern[concern] = (summaries[eventId].concern[concern] || 0) + 1;
    summaries[eventId].sentiment[sentiment] = (summaries[eventId].sentiment[sentiment] || 0) + 1;
  }

  return NextResponse.json({ ok: true, summaries });
}

