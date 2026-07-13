import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listOpsTodoFeed } from "@/lib/admin/ops-todo-feed";
import {
  cancelOpsTodoCalendarBlock,
  resolveOpsTodoStartsAt,
  syncOpsTodoToCalendar,
} from "@/lib/admin/ops-todo-calendar";
import {
  isOpsTodoPeriod,
  normalizeAnchorDate,
  type OpsTodoPeriod,
} from "@/lib/admin/ops-todo-period";
import { updateBookingPrep } from "@/lib/beta/host-calendar";
import type { PrepChecklistItem } from "@/lib/beta/host-prep-templates";
import { getIntroBookingById } from "@/lib/db/beta-intro-bookings";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  getOpsCompanyTargets,
  isOpsProductStageId,
  updateOpsCompanyTargets,
  type OpsProductStageId,
} from "@/lib/db/ops-targets";
import {
  createStageTodoTrio,
  createOpsTodo,
  deleteOpsTodo,
  getOpsTodoById,
  isOpsHostEnv,
  isOpsStageCategory,
  isOpsTodoCategory,
  isOpsTodoStatus,
  updateOpsTodo,
  type OpsStageCategory,
  type OpsTodoCategory,
} from "@/lib/db/ops-todos";
import { createProgramIssue } from "@/lib/db/program-issues";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const includeDone = url.searchParams.get("include_done") === "1";
  const categoryRaw = url.searchParams.get("category")?.trim() || "";
  const category =
    categoryRaw && isOpsTodoCategory(categoryRaw)
      ? (categoryRaw as OpsTodoCategory)
      : undefined;
  const periodRaw = url.searchParams.get("period")?.trim() || "day";
  const period: OpsTodoPeriod = isOpsTodoPeriod(periodRaw) ? periodRaw : "day";
  const anchor = normalizeAnchorDate(url.searchParams.get("anchor"));

  const [feed, targets] = await Promise.all([
    listOpsTodoFeed({ includeDone, category, period, anchor }),
    getOpsCompanyTargets(),
  ]);
  return jsonOk(request, {
    todos: feed.todos,
    targets,
    period: feed.period,
    range: feed.range,
    anchor,
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: {
    action?: string;
    id?: string;
    title?: string;
    category?: string;
    status?: string;
    notes?: string | null;
    due_on?: string | null;
    starts_at?: string | null;
    time_et?: string | null;
    sort_order?: number;
    host_env?: string | null;
    mvp_trio?: boolean;
    stage_trio?: boolean;
    sync_calendar?: boolean;
    source?: string;
    record_issue_care?: boolean;
    booking_id?: string;
    prep_item_id?: string;
    prep_done?: boolean;
    current_stage?: string;
    funding_target_cents?: number;
    funding_raised_cents?: number;
    monthly_income_target_cents?: number;
    monthly_income_current_cents?: number;
    customers_target?: number;
    customers_current?: number;
    targets_notes?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim() || "create";

  if (action === "create") {
    const title = body.title?.trim() || "";
    if (!title) {
      return jsonError(request, 400, { code: "missing_title", message: "Title required" });
    }

    const dueOn = body.due_on?.trim().slice(0, 10) || null;
    const startsAt =
      body.starts_at ||
      (dueOn
        ? resolveOpsTodoStartsAt({ dueOn, timeEt: body.time_et })
        : null);
    const syncCalendar = body.sync_calendar !== false && Boolean(dueOn || startsAt);
    const source =
      body.source === "agent" || body.source === "issue_care" ? body.source : "manual";

    if (body.mvp_trio || body.stage_trio) {
      const stageCat: OpsStageCategory = isOpsStageCategory(body.category || "")
        ? (body.category as OpsStageCategory)
        : "mvp_today";
      const rows = await createStageTodoTrio({
        title,
        category: stageCat,
        notes: body.notes,
        dueOn,
        startsAt,
        source,
        createdBy: admin.email,
      });
      if (!rows.length) {
        return jsonError(request, 502, {
          code: "create_failed",
          message:
            "Could not create stage todos. Apply migration 20260722130000_ops_stages_and_targets.sql if missing.",
        });
      }
      const synced = [];
      for (const row of rows) {
        synced.push(
          syncCalendar
            ? (await syncOpsTodoToCalendar({ todo: row, hostEmail: admin.email })) ?? row
            : row,
        );
      }
      return jsonOk(request, { ok: true, todos: synced });
    }

    const category = body.category?.trim() || "";
    if (!isOpsTodoCategory(category)) {
      return jsonError(request, 400, {
        code: "invalid_category",
        message: "Invalid category",
      });
    }
    if (body.host_env != null && body.host_env !== "" && !isOpsHostEnv(body.host_env)) {
      return jsonError(request, 400, {
        code: "invalid_host_env",
        message: "host_env must be esi_test, p4x2q8, or tryesi",
      });
    }

    let todo = await createOpsTodo({
      title,
      category,
      notes: body.notes,
      dueOn,
      startsAt,
      hostEnv: body.host_env && isOpsHostEnv(body.host_env) ? body.host_env : null,
      source,
      createdBy: admin.email,
    });
    if (!todo) {
      return jsonError(request, 502, {
        code: "create_failed",
        message:
          "Could not create todo. Apply migration 20260722120000_ops_todo_feed.sql if missing.",
      });
    }

    if (syncCalendar) {
      todo =
        (await syncOpsTodoToCalendar({ todo, hostEmail: admin.email })) ?? todo;
    }

    if (body.record_issue_care && category === "issues") {
      const issue = await createProgramIssue({
        reporterEmail: admin.email,
        reporterName: admin.email,
        reporterCohort: "team",
        source: "admin",
        product: "unknown",
        category: "bug",
        severity: "medium",
        environment: "production",
        title,
        summary: body.notes?.trim() || null,
      });
      if (issue) {
        const adminDb = createSupabaseServiceRoleClient();
        if (adminDb) {
          await adminDb
            .from("esi_ops_todos")
            .update({
              source: "issue_care",
              source_ref: `issue:${issue.id}`,
              updated_at: new Date().toISOString(),
              updated_by: admin.email.trim().toLowerCase(),
            })
            .eq("id", todo.id);
          const refreshed = await getOpsTodoById(todo.id);
          if (refreshed) todo = refreshed;
        }
      }
    }

    return jsonOk(request, { ok: true, todo });
  }

  if (action === "update") {
    const id = body.id?.trim();
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const patch: {
      title?: string;
      category?: OpsTodoCategory;
      status?: "todo" | "doing" | "done";
      notes?: string | null;
      dueOn?: string | null;
      startsAt?: string | null;
      sortOrder?: number;
    } = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.category !== undefined) {
      if (!isOpsTodoCategory(body.category)) {
        return jsonError(request, 400, {
          code: "invalid_category",
          message: "Invalid category",
        });
      }
      patch.category = body.category;
    }
    if (body.status !== undefined) {
      if (!isOpsTodoStatus(body.status)) {
        return jsonError(request, 400, {
          code: "invalid_status",
          message: "Invalid status",
        });
      }
      patch.status = body.status;
    }
    if (body.notes !== undefined) patch.notes = body.notes;
    if (body.due_on !== undefined) {
      patch.dueOn = body.due_on;
      if (body.due_on && body.time_et) {
        patch.startsAt = resolveOpsTodoStartsAt({
          dueOn: body.due_on,
          timeEt: body.time_et,
        });
      } else if (body.due_on === null || body.due_on === "") {
        patch.startsAt = null;
      }
    }
    if (body.starts_at !== undefined) patch.startsAt = body.starts_at;
    if (body.sort_order !== undefined) patch.sortOrder = body.sort_order;

    let todo = await updateOpsTodo({
      id,
      patch,
      updatedBy: admin.email,
    });
    if (!todo) {
      return jsonError(request, 502, {
        code: "update_failed",
        message: "Could not update todo",
      });
    }

    if (
      body.due_on !== undefined ||
      body.starts_at !== undefined ||
      body.time_et !== undefined ||
      body.sync_calendar === true
    ) {
      todo =
        (await syncOpsTodoToCalendar({ todo, hostEmail: admin.email })) ?? todo;
    }

    return jsonOk(request, { ok: true, todo });
  }

  if (action === "delete") {
    const id = body.id?.trim();
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const existing = await getOpsTodoById(id);
    const ok = await deleteOpsTodo(id);
    if (!ok) {
      return jsonError(request, 502, {
        code: "delete_failed",
        message: "Could not delete todo",
      });
    }
    await cancelOpsTodoCalendarBlock(existing?.calendar_booking_id);
    return jsonOk(request, { ok: true });
  }

  if (action === "update_targets") {
    const patch: {
      current_stage?: OpsProductStageId;
      funding_target_cents?: number;
      funding_raised_cents?: number;
      monthly_income_target_cents?: number;
      monthly_income_current_cents?: number;
      customers_target?: number;
      customers_current?: number;
      notes?: string | null;
    } = {};
    if (body.current_stage !== undefined) {
      if (!isOpsProductStageId(body.current_stage)) {
        return jsonError(request, 400, {
          code: "invalid_stage",
          message: "current_stage must be mvp, beta, or final",
        });
      }
      patch.current_stage = body.current_stage;
    }
    if (body.funding_target_cents !== undefined) {
      patch.funding_target_cents = body.funding_target_cents;
    }
    if (body.funding_raised_cents !== undefined) {
      patch.funding_raised_cents = body.funding_raised_cents;
    }
    if (body.monthly_income_target_cents !== undefined) {
      patch.monthly_income_target_cents = body.monthly_income_target_cents;
    }
    if (body.monthly_income_current_cents !== undefined) {
      patch.monthly_income_current_cents = body.monthly_income_current_cents;
    }
    if (body.customers_target !== undefined) {
      patch.customers_target = body.customers_target;
    }
    if (body.customers_current !== undefined) {
      patch.customers_current = body.customers_current;
    }
    if (body.targets_notes !== undefined) patch.notes = body.targets_notes;

    const targets = await updateOpsCompanyTargets({
      patch,
      updatedBy: admin.email,
    });
    if (!targets) {
      return jsonError(request, 502, {
        code: "targets_failed",
        message:
          "Could not save targets. Apply migration 20260722130000_ops_stages_and_targets.sql if missing.",
      });
    }
    return jsonOk(request, { ok: true, targets });
  }

  if (action === "toggle_prep") {
    const bookingId = body.booking_id?.trim();
    const prepItemId = body.prep_item_id?.trim();
    if (!bookingId || !prepItemId) {
      return jsonError(request, 400, {
        code: "missing_prep",
        message: "booking_id and prep_item_id required",
      });
    }
    const booking = await getIntroBookingById(bookingId);
    if (!booking) {
      return jsonError(request, 404, { code: "not_found", message: "Booking not found" });
    }
    const adminDb = createSupabaseServiceRoleClient();
    if (!adminDb) {
      return jsonError(request, 502, { code: "db", message: "Service role unavailable" });
    }
    const { data: prepRow } = await adminDb
      .from("beta_booking_prep")
      .select("checklist")
      .eq("booking_id", bookingId)
      .maybeSingle();
    const checklist = Array.isArray(prepRow?.checklist)
      ? (prepRow!.checklist as PrepChecklistItem[])
      : [];
    const next = checklist.map((item) =>
      item.id === prepItemId
        ? { ...item, done: body.prep_done ?? !item.done }
        : item,
    );
    await updateBookingPrep({
      bookingId,
      hostEmail: booking.host_email,
      checklist: next,
    });
    return jsonOk(request, { ok: true });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message:
      'action must be "create", "update", "delete", "toggle_prep", or "update_targets"',
  });
}
