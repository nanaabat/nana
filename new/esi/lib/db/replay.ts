import { createSupabaseServerClient } from "@/lib/db/server";
import { missingSchemaColumn } from "@/lib/db/schema-compat";

type ReplayEvent = {
  id: string;
  project_id: string;
  state_id: string | null;
  event_kind: string;
  event_name: string;
  lane_key: string | null;
  actor_user_id: string | null;
  actor_type: string;
  intent: string | null;
  payload: Record<string, unknown>;
  happened_at: string;
};

function toReplayEventFromOoo(row: Record<string, unknown>): ReplayEvent {
  return {
    id: String(row.id || ""),
    project_id: String(row.project_id || ""),
    state_id: row.state_id ? String(row.state_id) : null,
    event_kind: String(row.event_kind || "action"),
    event_name: String(row.event_name || ""),
    lane_key: row.lane_key ? String(row.lane_key) : null,
    actor_user_id: row.actor_user_id ? String(row.actor_user_id) : null,
    actor_type: String(row.actor_type || "human"),
    intent: row.intent ? String(row.intent) : null,
    payload: row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {},
    happened_at: String(row.happened_at || ""),
  };
}

function toReplayEventFromProv(row: Record<string, unknown>): ReplayEvent {
  const eventType = String(row.event_type || "");
  return {
    id: String(row.id || ""),
    project_id: String(row.project_id || ""),
    state_id: row.state_id ? String(row.state_id) : null,
    event_kind:
      eventType === "compare"
        ? "review"
        : eventType === "commit" || eventType === "restore"
          ? "decision"
          : "action",
    event_name: eventType || "event",
    lane_key: row.lane_key ? String(row.lane_key) : null,
    actor_user_id: row.actor_user_id ? String(row.actor_user_id) : null,
    actor_type: String(row.actor_type || "human"),
    intent: null,
    payload: row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : {},
    happened_at: String(row.happened_at || row.created_at || ""),
  };
}

async function listCoreReplayEvents(projectId: string, limit = 200): Promise<ReplayEvent[]> {
  const supabase = await createSupabaseServerClient();
  const { data: oooRows, error: oooErr } = await supabase
    .from("ooo_events")
    .select("id, project_id, state_id, event_kind, event_name, lane_key, actor_user_id, actor_type, intent, payload, happened_at")
    .eq("project_id", projectId)
    .order("happened_at", { ascending: false })
    .limit(limit);
  if (!oooErr) {
    const oooEvents = ((oooRows ?? []) as Record<string, unknown>[]).map(toReplayEventFromOoo);
    if (oooEvents.length > 0) {
      return oooEvents;
    }
    // Backfill for projects that predate ooo_events: fall through to provenance.
  }
  if (oooErr) {
    const msg = String(oooErr?.message || "");
    const missingOoo = /ooo_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
    if (!missingOoo) throw new Error(msg);
  }

  const { data: provRows, error: provErr } = await supabase
    .from("provenance_events")
    .select("id, project_id, state_id, event_type, actor_user_id, actor_type, lane_key, metadata, happened_at, created_at")
    .eq("project_id", projectId)
    .order("happened_at", { ascending: false })
    .limit(limit);
  if (provErr) {
    const msg = String(provErr.message || "");
    const missingProv = /provenance_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
    if (!missingProv) throw new Error(msg);
    // Fall through to states synthesis when provenance_events is absent.
  } else {
    const provEvents = ((provRows ?? []) as Record<string, unknown>[]).map(toReplayEventFromProv);
    if (provEvents.length > 0) {
      return provEvents;
    }
  }

  // Final fallback: synthesize replay events from states for older projects with no event logs.
  const { data: stateRows, error: stateErr } = await supabase
    .from("states")
    .select("id, project_id, lane_key, created_at, commit_message")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (stateErr) throw new Error(stateErr.message);
  return ((stateRows ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id || ""),
    project_id: String(row.project_id || projectId),
    state_id: String(row.id || ""),
    event_kind: "decision",
    event_name: "commit_state",
    lane_key: row.lane_key ? String(row.lane_key) : null,
    actor_user_id: null,
    actor_type: "human",
    intent: row.commit_message ? String(row.commit_message) : null,
    payload: {},
    happened_at: String(row.created_at || ""),
  }));
}

function mapReplayMomentRow(r: Record<string, unknown>, includeBranch: boolean) {
  return {
    id: String(r.id || ""),
    created_at: String(r.created_at || ""),
    commit_message: r.commit_message ? String(r.commit_message) : null,
    lane_key: r.lane_key ? String(r.lane_key) : null,
    parent_state_id: r.parent_state_id ? String(r.parent_state_id) : null,
    branch_name: includeBranch && r.branch_name ? String(r.branch_name) : null,
    current: Boolean(r.current),
    ooo_version: r.ooo_version ? String(r.ooo_version) : null,
  };
}

export async function listReplayMoments(projectId: string, limit = 80) {
  const supabase = await createSupabaseServerClient();
  const runSelect = (includeBranch: boolean, includeOoo: boolean) => {
    const cols = [
      "id",
      "created_at",
      "commit_message",
      "lane_key",
      "parent_state_id",
      "current",
      ...(includeBranch ? ["branch_name"] : []),
      ...(includeOoo ? ["ooo_version"] : []),
    ].join(", ");
    return supabase
      .from("states")
      .select(cols)
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(limit);
  };

  let includeBranch = true;
  let includeOoo = true;
  let { data, error } = await runSelect(includeBranch, includeOoo);
  let msg = String(error?.message || "");

  if (error && missingSchemaColumn(msg, "ooo_version")) {
    includeOoo = false;
    ({ data, error } = await runSelect(includeBranch, includeOoo));
    msg = String(error?.message || "");
  }
  if (error && missingSchemaColumn(msg, "branch_name")) {
    includeBranch = false;
    ({ data, error } = await runSelect(includeBranch, includeOoo));
    msg = String(error?.message || "");
    if (error && missingSchemaColumn(msg, "ooo_version") && includeOoo) {
      includeOoo = false;
      ({ data, error } = await runSelect(includeBranch, includeOoo));
      msg = String(error?.message || "");
    }
  }
  if (error) throw new Error(msg);

  return ((data ?? []) as unknown as Record<string, unknown>[]).map((r) =>
    mapReplayMomentRow(r, includeBranch),
  );
}

export async function listReplayEvents(projectId: string, limit = 200) {
  return listCoreReplayEvents(projectId, limit);
}

export async function listReplayDecisions(projectId: string, limit = 120) {
  const [events, reviews] = await Promise.all([
    listCoreReplayEvents(projectId, limit * 2),
    (async () => {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from("pull_request_reviews")
        .select("id, pull_request_id, reviewer_user_id, decision, body, created_at")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) {
        const msg = String(error.message || "");
        const missing = /pull_request_reviews|relation .* does not exist|schema cache|PGRST/i.test(msg);
        if (missing) return [];
        throw new Error(msg);
      }
      return (data ?? []) as Record<string, unknown>[];
    })(),
  ]);

  const eventDecisions = events
    .filter((e) => e.event_kind === "decision" || e.event_kind === "merge" || e.event_kind === "review")
    .slice(0, limit)
    .map((e) => ({
      source: "event",
      id: e.id,
      happened_at: e.happened_at,
      title: e.event_name,
      actor_user_id: e.actor_user_id,
      actor_type: e.actor_type,
      lane_key: e.lane_key,
      intent: e.intent,
      payload: e.payload,
    }));

  const reviewDecisions = reviews.map((r) => ({
    source: "pr_review",
    id: String(r.id || ""),
    happened_at: String(r.created_at || ""),
    title: `review:${String(r.decision || "commented")}`,
    actor_user_id: r.reviewer_user_id ? String(r.reviewer_user_id) : null,
    actor_type: "human",
    lane_key: null,
    intent: null,
    payload: {
      pull_request_id: r.pull_request_id ? String(r.pull_request_id) : null,
      body: r.body ? String(r.body) : null,
    },
  }));

  return [...eventDecisions, ...reviewDecisions]
    .sort((a, b) => String(b.happened_at).localeCompare(String(a.happened_at)))
    .slice(0, limit);
}

export async function listReplayOutcomes(projectId: string, limit = 120) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_outcomes")
    .select(
      "id, project_id, source_event_id, source_state_id, outcome_type, impact_scope, severity, confidence_status, summary, details, created_at"
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    const msg = String(error.message || "");
    const missing = /ooo_outcomes|relation .* does not exist|schema cache|PGRST/i.test(msg);
    if (missing) return [];
    throw new Error(msg);
  }
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...r,
    id: String(r.id || ""),
    title: `outcome:${String(r.outcome_type || "unknown")}`,
    happened_at: String(r.created_at || ""),
    payload: r.details && typeof r.details === "object" ? r.details : {},
  }));
}

export async function listReplayEpisodes(projectId: string, limit = 80) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_narrative_episodes")
    .select("id, project_id, start_event_id, end_event_id, phase, title, summary, confidence_status, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    const msg = String(error.message || "");
    const missing = /ooo_narrative_episodes|relation .* does not exist|schema cache|PGRST/i.test(msg);
    if (missing) return [];
    throw new Error(msg);
  }
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...r,
    id: String(r.id || ""),
    happened_at: String(r.created_at || ""),
    payload: {
      start_event_id: r.start_event_id ? String(r.start_event_id) : null,
      end_event_id: r.end_event_id ? String(r.end_event_id) : null,
      phase: String(r.phase || ""),
      summary: String(r.summary || ""),
      confidence_status: String(r.confidence_status || ""),
    },
  }));
}

export async function listProjectConstraints(projectId: string, limit = 150) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_constraints")
    .select("id, project_id, state_id, constraint_type, title, description, value_json, severity, source, active, created_at, updated_at")
    .eq("project_id", projectId)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) {
    const msg = String(error.message || "");
    const missing = /ooo_constraints|relation .* does not exist|schema cache|PGRST/i.test(msg);
    if (missing) return [];
    throw new Error(msg);
  }
  return (data ?? []) as Record<string, unknown>[];
}

