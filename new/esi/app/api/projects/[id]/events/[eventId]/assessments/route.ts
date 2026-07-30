import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServerClient } from "@/lib/db/server";

const PERSPECTIVES = ["architect", "engineer", "client", "artist", "producer", "manufacturing", "system", "agent", "other"];
const CONCERN_CLASSES = ["aesthetic", "functional", "performance", "cost", "manufacturability", "emotional", "safety", "schedule", "other"];
const SENTIMENTS = ["positive", "neutral", "negative", "mixed"];
const CONFIDENCE = ["confirmed", "inferred", "uncertain", "conflicting"];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; eventId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, eventId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_event_assessments")
    .select(
      "id, event_id, perspective, concern_class, sentiment, confidence_status, summary, details, author_user_id, created_at"
    )
    .eq("project_id", projectId)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, assessments: data ?? [] });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; eventId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, eventId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!(role === "owner" || role === "maintainer" || role === "reviewer" || role === "contributor")) {
    return NextResponse.json({ error: "You do not have permission to add assessments." }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const summary = String(body.summary || "").trim();
  if (!summary) return NextResponse.json({ error: "summary is required." }, { status: 400 });
  const perspective = String(body.perspective || "other");
  const concernClass = String(body.concern_class || "other");
  const sentiment = String(body.sentiment || "neutral");
  const confidence = String(body.confidence_status || "inferred");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("ooo_event_assessments").insert({
    id: crypto.randomUUID(),
    project_id: projectId,
    event_id: eventId,
    perspective: PERSPECTIVES.includes(perspective) ? perspective : "other",
    concern_class: CONCERN_CLASSES.includes(concernClass) ? concernClass : "other",
    sentiment: SENTIMENTS.includes(sentiment) ? sentiment : "neutral",
    confidence_status: CONFIDENCE.includes(confidence) ? confidence : "inferred",
    summary,
    details: body.details && typeof body.details === "object" ? body.details : {},
    author_user_id: user.id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

