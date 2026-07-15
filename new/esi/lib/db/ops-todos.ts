import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { randomUUID } from "crypto";

export const OPS_TODO_CATEGORIES = [
  { id: "meetings", label: "Meetings" },
  { id: "operations", label: "Operations" },
  { id: "engineering", label: "Engineering" },
  { id: "mvp_today", label: "MVP stage" },
  { id: "stage_beta", label: "Beta stage" },
  { id: "stage_final", label: "Final ready" },
  { id: "people_testers", label: "People / testers" },
  { id: "issues", label: "Issues to resolve" },
  { id: "other", label: "Other" },
] as const;

/** Categories that support per-host (esi-test / p4x2q8 / tryesi) trios. */
export const OPS_STAGE_CATEGORIES = [
  "mvp_today",
  "stage_beta",
  "stage_final",
] as const;

export type OpsStageCategory = (typeof OPS_STAGE_CATEGORIES)[number];

export const OPS_HOST_ENVS = [
  { id: "esi_test", label: "esi-test" },
  { id: "p4x2q8", label: "p4x2q8" },
  { id: "tryesi", label: "tryesi" },
] as const;

export type OpsTodoCategory = (typeof OPS_TODO_CATEGORIES)[number]["id"];
export type OpsTodoStatus = "todo" | "doing" | "done";
export type OpsHostEnv = (typeof OPS_HOST_ENVS)[number]["id"];
export type OpsTodoSource = "manual" | "calendar" | "agent" | "issue_care";

export type OpsTodoRow = {
  id: string;
  title: string;
  category: OpsTodoCategory;
  status: OpsTodoStatus;
  notes: string | null;
  due_on: string | null;
  starts_at: string | null;
  sort_order: number;
  host_env: OpsHostEnv | null;
  mvp_group_id: string | null;
  source: OpsTodoSource;
  source_ref: string | null;
  calendar_booking_id: string | null;
  created_by: string | null;
  updated_by: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

const CATEGORY_SET = new Set<string>(OPS_TODO_CATEGORIES.map((c) => c.id));
const STATUS_SET = new Set<string>(["todo", "doing", "done"]);
const HOST_ENV_SET = new Set<string>(OPS_HOST_ENVS.map((h) => h.id));
const SOURCE_SET = new Set<string>(["manual", "calendar", "agent", "issue_care"]);

function mapRow(raw: Record<string, unknown>): OpsTodoRow {
  const hostRaw = raw.host_env != null ? String(raw.host_env) : "";
  const sourceRaw = String(raw.source ?? "manual");
  return {
    id: String(raw.id),
    title: String(raw.title ?? ""),
    category: (CATEGORY_SET.has(String(raw.category))
      ? String(raw.category)
      : "other") as OpsTodoCategory,
    status: (STATUS_SET.has(String(raw.status))
      ? String(raw.status)
      : "todo") as OpsTodoStatus,
    notes: (raw.notes as string | null) ?? null,
    due_on: raw.due_on ? String(raw.due_on).slice(0, 10) : null,
    starts_at: raw.starts_at ? String(raw.starts_at) : null,
    sort_order: Number(raw.sort_order ?? 0),
    host_env: HOST_ENV_SET.has(hostRaw) ? (hostRaw as OpsHostEnv) : null,
    mvp_group_id: raw.mvp_group_id ? String(raw.mvp_group_id) : null,
    source: (SOURCE_SET.has(sourceRaw) ? sourceRaw : "manual") as OpsTodoSource,
    source_ref: (raw.source_ref as string | null) ?? null,
    calendar_booking_id: raw.calendar_booking_id
      ? String(raw.calendar_booking_id)
      : null,
    created_by: (raw.created_by as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    completed_at: (raw.completed_at as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export function isOpsStageCategory(value: string): value is OpsStageCategory {
  return (OPS_STAGE_CATEGORIES as readonly string[]).includes(value);
}

export function isOpsTodoCategory(value: string): value is OpsTodoCategory {
  return CATEGORY_SET.has(value);
}

export function isOpsTodoStatus(value: string): value is OpsTodoStatus {
  return STATUS_SET.has(value);
}

export function isOpsHostEnv(value: string): value is OpsHostEnv {
  return HOST_ENV_SET.has(value);
}

export async function listOpsTodos(params?: {
  includeDone?: boolean;
  category?: OpsTodoCategory;
}): Promise<OpsTodoRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let q = admin
    .from("esi_ops_todos")
    .select("*")
    .order("status", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(400);

  if (!params?.includeDone) {
    q = q.neq("status", "done");
  }
  if (params?.category) {
    q = q.eq("category", params.category);
  }

  const { data, error } = await q;
  if (error) {
    if (/esi_ops_todos|relation|does not exist/i.test(error.message)) return [];
    console.error("[ops-todos] list", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
}

export async function getOpsTodoById(id: string): Promise<OpsTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_ops_todos")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function findOpenOpsTodoBySourceRef(
  sourceRef: string,
): Promise<OpsTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const ref = sourceRef.trim();
  if (!ref) return null;

  const { data, error } = await admin
    .from("esi_ops_todos")
    .select("*")
    .eq("source_ref", ref)
    .in("status", ["todo", "doing"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[ops-todos] findOpenBySourceRef", error.message);
    return null;
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

export async function createOpsTodo(input: {
  title: string;
  category: OpsTodoCategory;
  notes?: string | null;
  dueOn?: string | null;
  startsAt?: string | null;
  hostEnv?: OpsHostEnv | null;
  mvpGroupId?: string | null;
  source?: OpsTodoSource;
  sourceRef?: string | null;
  createdBy?: string | null;
}): Promise<OpsTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const title = input.title.trim().slice(0, 300);
  if (!title) return null;

  const { data, error } = await admin
    .from("esi_ops_todos")
    .insert({
      title,
      category: input.category,
      notes: input.notes?.trim().slice(0, 4000) || null,
      due_on: input.dueOn?.trim().slice(0, 10) || null,
      starts_at: input.startsAt || null,
      host_env: input.hostEnv ?? null,
      mvp_group_id: input.mvpGroupId ?? null,
      source: input.source ?? "manual",
      source_ref: input.sourceRef ?? null,
      created_by: input.createdBy?.trim().toLowerCase() || null,
      updated_by: input.createdBy?.trim().toLowerCase() || null,
      status: "todo",
    })
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[ops-todos] create", error.message);
    return null;
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

/** Create three host rows for an MVP / Beta / Final stage checklist item. */
export async function createStageTodoTrio(input: {
  title: string;
  category?: OpsStageCategory;
  notes?: string | null;
  dueOn?: string | null;
  startsAt?: string | null;
  source?: OpsTodoSource;
  createdBy?: string | null;
}): Promise<OpsTodoRow[]> {
  const category: OpsStageCategory = isOpsStageCategory(input.category || "")
    ? (input.category as OpsStageCategory)
    : "mvp_today";
  const groupId = randomUUID();
  const rows: OpsTodoRow[] = [];
  for (const host of OPS_HOST_ENVS) {
    const row = await createOpsTodo({
      title: input.title,
      category,
      notes: input.notes,
      dueOn: input.dueOn,
      startsAt: input.startsAt,
      hostEnv: host.id,
      mvpGroupId: groupId,
      source: input.source ?? "manual",
      createdBy: input.createdBy,
    });
    if (row) rows.push(row);
  }
  return rows;
}

/** @deprecated Prefer createStageTodoTrio */
export async function createMvpTodoTrio(input: {
  title: string;
  notes?: string | null;
  dueOn?: string | null;
  startsAt?: string | null;
  source?: OpsTodoSource;
  createdBy?: string | null;
}): Promise<OpsTodoRow[]> {
  return createStageTodoTrio({ ...input, category: "mvp_today" });
}

export async function updateOpsTodo(input: {
  id: string;
  patch: {
    title?: string;
    category?: OpsTodoCategory;
    status?: OpsTodoStatus;
    notes?: string | null;
    dueOn?: string | null;
    startsAt?: string | null;
    sortOrder?: number;
    hostEnv?: OpsHostEnv | null;
    calendarBookingId?: string | null;
  };
  updatedBy?: string | null;
}): Promise<OpsTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: input.updatedBy?.trim().toLowerCase() || null,
  };
  if (input.patch.title !== undefined) {
    patch.title = input.patch.title.trim().slice(0, 300);
  }
  if (input.patch.category !== undefined) patch.category = input.patch.category;
  if (input.patch.notes !== undefined) {
    patch.notes = input.patch.notes?.trim().slice(0, 4000) || null;
  }
  if (input.patch.dueOn !== undefined) {
    patch.due_on = input.patch.dueOn?.trim().slice(0, 10) || null;
  }
  if (input.patch.startsAt !== undefined) {
    patch.starts_at = input.patch.startsAt || null;
  }
  if (input.patch.sortOrder !== undefined) {
    patch.sort_order = Number(input.patch.sortOrder) || 0;
  }
  if (input.patch.hostEnv !== undefined) {
    patch.host_env = input.patch.hostEnv;
  }
  if (input.patch.calendarBookingId !== undefined) {
    patch.calendar_booking_id = input.patch.calendarBookingId;
  }
  if (input.patch.status !== undefined) {
    patch.status = input.patch.status;
    patch.completed_at =
      input.patch.status === "done" ? new Date().toISOString() : null;
  }

  const { data, error } = await admin
    .from("esi_ops_todos")
    .update(patch)
    .eq("id", input.id)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[ops-todos] update", error.message);
    return null;
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

export async function deleteOpsTodo(id: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { error } = await admin.from("esi_ops_todos").delete().eq("id", id);
  if (error) {
    console.error("[ops-todos] delete", error.message);
    return false;
  }
  return true;
}
