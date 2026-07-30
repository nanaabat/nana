import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import {
  type BetaTodoRole,
  type BetaTodoStatus,
  type BetaTodoTemplate,
  daysUntil,
  formatTestingDayLabel,
  isUrgentForTestingDay,
  nextTestingDayFromWindows,
  templatesForRole,
} from "@/lib/beta/todos";

export type BetaHubTodoRow = {
  id: string;
  user_id: string | null;
  email: string;
  role: BetaTodoRole;
  template_key: string;
  title: string;
  description: string | null;
  status: BetaTodoStatus;
  due_on: string | null;
  urgent: boolean;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type BetaTesterScheduleRow = {
  email: string;
  testing_day: string | null;
  meeting_at: string | null;
  notes: string | null;
};

function isMissingTable(message: string): boolean {
  return /beta_hub_todos|beta_tester_schedule|relation|does not exist|schema cache/i.test(
    message,
  );
}

function mapTodo(raw: Record<string, unknown>): BetaHubTodoRow {
  return {
    id: String(raw.id),
    user_id: (raw.user_id as string | null) ?? null,
    email: String(raw.email).toLowerCase(),
    role: (raw.role as BetaTodoRole) ?? "tester",
    template_key: String(raw.template_key),
    title: String(raw.title),
    description: (raw.description as string | null) ?? null,
    status: (raw.status as BetaTodoStatus) ?? "todo",
    due_on: (raw.due_on as string | null) ?? null,
    urgent: Boolean(raw.urgent),
    sort_order: Number(raw.sort_order ?? 0),
    completed_at: (raw.completed_at as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function getTesterSchedule(
  email: string,
): Promise<BetaTesterScheduleRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("beta_tester_schedule")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return null;
    return null;
  }
  if (!data) return null;
  return {
    email: String(data.email).toLowerCase(),
    testing_day: (data.testing_day as string | null) ?? null,
    meeting_at: (data.meeting_at as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
  };
}

export async function getUpcomingMeetingForEmail(
  email: string,
): Promise<{ starts_at: string; booking_kind: string } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("beta_intro_bookings")
    .select("starts_at, booking_kind")
    .eq("applicant_email", email.trim().toLowerCase())
    .eq("status", "confirmed")
    .gte("starts_at", now)
    .order("starts_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (/beta_intro_bookings|relation|does not exist/i.test(error.message)) return null;
    return null;
  }
  if (!data) return null;
  return {
    starts_at: String(data.starts_at),
    booking_kind: String(data.booking_kind ?? "intro"),
  };
}

async function listStoredTodos(
  email: string,
  role: BetaTodoRole,
): Promise<BetaHubTodoRow[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("beta_hub_todos")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .eq("role", role)
    .order("sort_order", { ascending: true });
  if (error) {
    if (isMissingTable(error.message)) return null;
    console.error("[beta_hub_todos] list", error.message);
    return null;
  }
  return (data ?? []).map((r) => mapTodo(r as Record<string, unknown>));
}

async function upsertTodoRow(input: {
  userId: string | null;
  email: string;
  role: BetaTodoRole;
  template: BetaTodoTemplate;
  dueOn: string | null;
  urgent: boolean;
  existing?: BetaHubTodoRow | null;
}): Promise<BetaHubTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const email = input.email.trim().toLowerCase();
  const payload = {
    user_id: input.userId,
    email,
    role: input.role,
    template_key: input.template.key,
    title: input.template.title,
    description: input.template.description,
    status: input.existing?.status ?? "todo",
    due_on: input.dueOn,
    urgent: input.urgent,
    sort_order: input.template.sort_order,
    completed_at: input.existing?.completed_at ?? null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await admin
    .from("beta_hub_todos")
    .upsert(payload, { onConflict: "email,role,template_key" })
    .select("*")
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return null;
    console.error("[beta_hub_todos] upsert", error.message);
    return null;
  }
  return data ? mapTodo(data as Record<string, unknown>) : null;
}

export type BetaHubTodoView = BetaHubTodoRow & {
  /** Synthetic when DB missing — not persisted. */
  ephemeral?: boolean;
};

export type BetaTodosBundle = {
  role: BetaTodoRole;
  todos: BetaHubTodoView[];
  testing_day: string | null;
  testing_day_label: string | null;
  days_until_testing: number | null;
  upcoming_meeting: { starts_at: string; booking_kind: string } | null;
  db_status: "ok" | "missing";
};

export async function ensureAndListBetaTodos(input: {
  userId: string | null;
  email: string;
  role: BetaTodoRole;
}): Promise<BetaTodosBundle> {
  const email = input.email.trim().toLowerCase();
  const [profile, schedule, meeting, stored] = await Promise.all([
    getTesterProfileByEmail(email),
    getTesterSchedule(email),
    getUpcomingMeetingForEmail(email),
    listStoredTodos(email, input.role),
  ]);

  let testingDate: Date | null = null;
  let testingLabel: string | null = null;
  if (schedule?.testing_day) {
    testingDate = new Date(`${schedule.testing_day}T12:00:00`);
    testingLabel = formatTestingDayLabel(testingDate);
  } else {
    const next = nextTestingDayFromWindows(profile?.test_windows ?? []);
    if (next) {
      testingDate = next.date;
      testingLabel = `${formatTestingDayLabel(next.date)} · ${next.label}`;
    }
  }
  if (meeting?.starts_at && !testingDate) {
    testingDate = new Date(meeting.starts_at);
    testingLabel = formatTestingDayLabel(testingDate);
  }

  const daysTo = testingDate ? daysUntil(testingDate) : null;
  const dueOn =
    testingDate && !Number.isNaN(testingDate.getTime())
      ? testingDate.toISOString().slice(0, 10)
      : null;

  const templates = templatesForRole(input.role);
  const byKey = new Map((stored ?? []).map((t) => [t.template_key, t]));

  if (stored === null) {
    // Table missing — return ephemeral checklist so UI still works.
    const todos: BetaHubTodoView[] = templates.map((t) => ({
      id: `ephemeral:${input.role}:${t.key}`,
      user_id: input.userId,
      email,
      role: input.role,
      template_key: t.key,
      title: t.title,
      description: t.description,
      status: "todo" as const,
      due_on: dueOn,
      urgent: isUrgentForTestingDay(t, daysTo),
      sort_order: t.sort_order,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ephemeral: true,
    }));
    return {
      role: input.role,
      todos,
      testing_day: dueOn,
      testing_day_label: testingLabel,
      days_until_testing: daysTo,
      upcoming_meeting: meeting,
      db_status: "missing",
    };
  }

  const todos: BetaHubTodoView[] = [];
  for (const t of templates) {
    const urgent = isUrgentForTestingDay(t, daysTo);
    const existing = byKey.get(t.key) ?? null;
    const row =
      (await upsertTodoRow({
        userId: input.userId,
        email,
        role: input.role,
        template: t,
        dueOn,
        urgent,
        existing,
      })) ??
      existing ?? {
        id: `local:${input.role}:${t.key}`,
        user_id: input.userId,
        email,
        role: input.role,
        template_key: t.key,
        title: t.title,
        description: t.description,
        status: "todo" as const,
        due_on: dueOn,
        urgent,
        sort_order: t.sort_order,
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ephemeral: true,
      };
    todos.push({ ...row, urgent: row.urgent || urgent });
  }

  todos.sort((a, b) => a.sort_order - b.sort_order);
  return {
    role: input.role,
    todos,
    testing_day: dueOn,
    testing_day_label: testingLabel,
    days_until_testing: daysTo,
    upcoming_meeting: meeting,
    db_status: "ok",
  };
}

export async function updateBetaTodoStatus(input: {
  email: string;
  role: BetaTodoRole;
  templateKey: string;
  status: BetaTodoStatus;
}): Promise<BetaHubTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const completed_at =
    input.status === "done" || input.status === "skipped"
      ? new Date().toISOString()
      : null;
  const { data, error } = await admin
    .from("beta_hub_todos")
    .update({
      status: input.status,
      completed_at,
      updated_at: new Date().toISOString(),
    })
    .eq("email", input.email.trim().toLowerCase())
    .eq("role", input.role)
    .eq("template_key", input.templateKey)
    .select("*")
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return null;
    console.error("[beta_hub_todos] update", error.message);
    return null;
  }
  return data ? mapTodo(data as Record<string, unknown>) : null;
}
