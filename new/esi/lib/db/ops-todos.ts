import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export const OPS_TODO_CATEGORIES = [
  { id: "meetings", label: "Meetings" },
  { id: "operations", label: "Operations" },
  { id: "engineering", label: "Engineering" },
  { id: "mvp_today", label: "MVP today" },
  { id: "people_testers", label: "People / testers" },
  { id: "issues", label: "Issues to resolve" },
  { id: "other", label: "Other" },
] as const;

export type OpsTodoCategory = (typeof OPS_TODO_CATEGORIES)[number]["id"];
export type OpsTodoStatus = "todo" | "doing" | "done";

export type OpsTodoRow = {
  id: string;
  title: string;
  category: OpsTodoCategory;
  status: OpsTodoStatus;
  notes: string | null;
  due_on: string | null;
  sort_order: number;
  created_by: string | null;
  updated_by: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

const CATEGORY_SET = new Set<string>(OPS_TODO_CATEGORIES.map((c) => c.id));
const STATUS_SET = new Set<string>(["todo", "doing", "done"]);

function mapRow(raw: Record<string, unknown>): OpsTodoRow {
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
    sort_order: Number(raw.sort_order ?? 0),
    created_by: (raw.created_by as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    completed_at: (raw.completed_at as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export function isOpsTodoCategory(value: string): value is OpsTodoCategory {
  return CATEGORY_SET.has(value);
}

export function isOpsTodoStatus(value: string): value is OpsTodoStatus {
  return STATUS_SET.has(value);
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

export async function createOpsTodo(input: {
  title: string;
  category: OpsTodoCategory;
  notes?: string | null;
  dueOn?: string | null;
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

export async function updateOpsTodo(input: {
  id: string;
  patch: {
    title?: string;
    category?: OpsTodoCategory;
    status?: OpsTodoStatus;
    notes?: string | null;
    dueOn?: string | null;
    sortOrder?: number;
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
  if (input.patch.sortOrder !== undefined) {
    patch.sort_order = Number(input.patch.sortOrder) || 0;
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
