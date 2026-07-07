import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServerClient } from "@/lib/db/server";

function isMissingRelationError(message: string): boolean {
  return /relation .* does not exist|schema cache|PGRST|column .* does not exist|unexpected input/i.test(message);
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!(role === "owner" || role === "maintainer" || role === "reviewer" || role === "contributor")) {
    return NextResponse.json({ error: "You do not have permission to seed replay memory." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: stateRow } = await supabase
    .from("states")
    .select("id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const stateId = stateRow?.id ? String(stateRow.id) : null;
  const now = new Date().toISOString();
  const result: Record<string, unknown> = {
    seeded: [],
    skipped: [],
  };

  const seeded = result.seeded as string[];
  const skipped = result.skipped as string[];

  const eventId = crypto.randomUUID();
  {
    const { error } = await supabase.from("ooo_events").insert({
      id: eventId,
      project_id: projectId,
      state_id: stateId,
      event_kind: "action",
      event_name: "seed_replay_event",
      lane_key: null,
      actor_user_id: user.id,
      actor_type: "human",
      intent: "Seed replay timeline for onboarding/demo.",
      payload: {
        seeded_by: user.id,
        mode: "demo",
      },
      happened_at: now,
      confidence_status: "confirmed",
      ambiguity_note: null,
      change_unit_type: "event",
      change_unit_label: "seed",
    });
    if (error) {
      if (isMissingRelationError(String(error.message || ""))) skipped.push("ooo_events");
      else return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      seeded.push("ooo_events");
    }
  }

  {
    const { error } = await supabase.from("ooo_constraints").insert({
      id: crypto.randomUUID(),
      project_id: projectId,
      state_id: stateId,
      constraint_type: "design_intent",
      title: "Seed: preserve core spatial rhythm",
      description: "Demo constraint seeded from desktop to activate replay constraints mode.",
      value_json: { source: "seed", status: "active" },
      severity: "medium",
      source: "system",
      active: true,
      created_by: user.id,
    });
    if (error) {
      if (isMissingRelationError(String(error.message || ""))) skipped.push("ooo_constraints");
      else return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      seeded.push("ooo_constraints");
    }
  }

  {
    const { error } = await supabase.from("ooo_outcomes").insert({
      id: crypto.randomUUID(),
      project_id: projectId,
      source_event_id: eventId,
      source_state_id: stateId,
      outcome_type: "adopted",
      impact_scope: "experience",
      severity: "low",
      confidence_status: "inferred",
      summary: "Seeded replay outcome for UI verification.",
      details: { source: "seed" },
      created_by: user.id,
    });
    if (error) {
      if (isMissingRelationError(String(error.message || ""))) skipped.push("ooo_outcomes");
      else return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      seeded.push("ooo_outcomes");
    }
  }

  {
    const { error } = await supabase.from("ooo_narrative_episodes").insert({
      id: crypto.randomUUID(),
      project_id: projectId,
      start_event_id: eventId,
      end_event_id: eventId,
      phase: "exploration",
      title: "Seeded episode",
      summary: "Replay seed to initialize episode timeline surface.",
      confidence_status: "inferred",
      created_by: user.id,
    });
    if (error) {
      if (isMissingRelationError(String(error.message || ""))) skipped.push("ooo_narrative_episodes");
      else return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      seeded.push("ooo_narrative_episodes");
    }
  }

  {
    const { error } = await supabase.from("ooo_event_assessments").insert({
      id: crypto.randomUUID(),
      project_id: projectId,
      event_id: eventId,
      perspective: "system",
      concern_class: "functional",
      sentiment: "positive",
      confidence_status: "inferred",
      summary: "Seed assessment for replay event.",
      details: { source: "seed" },
      author_user_id: user.id,
    });
    if (error) {
      if (isMissingRelationError(String(error.message || ""))) skipped.push("ooo_event_assessments");
      else return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      seeded.push("ooo_event_assessments");
    }
  }

  return NextResponse.json({
    ok: true,
    project_id: projectId,
    event_id: seeded.includes("ooo_events") ? eventId : null,
    seeded,
    skipped,
  });
}

