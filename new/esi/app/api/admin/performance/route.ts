import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  SUBJECT_FRAMEWORKS,
  TESTER_DISCOUNT_LADDER,
  TESTER_DISCOUNT_LADDER_VERSION,
  PERFORMANCE_LAWS_GLOBAL,
  deriveTesterBand,
  validateReviewPacket,
  type PerformanceBand,
  type PerformanceSubjectKind,
} from "@/lib/performance/frameworks";
import {
  createPerformanceCycle,
  deletePerformanceReview,
  ensureDefaultPerformanceCycle,
  listPerformanceCycles,
  listReviewsForCycle,
  listTesterDiscountEntitlements,
  updatePerformanceCycleStatus,
  upsertPerformanceReview,
} from "@/lib/db/performance";

const KINDS = new Set<PerformanceSubjectKind>([
  "employee",
  "tester",
  "founder",
  "advisor",
  "vc_lens",
]);

const BANDS = new Set<PerformanceBand>([
  "needs_focus",
  "developing",
  "strong",
  "exceptional",
]);

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const cycleId = url.searchParams.get("cycle_id")?.trim() || "";

  let cycles = await listPerformanceCycles();
  if (!cycles.length) {
    const created = await ensureDefaultPerformanceCycle(gate.admin.email);
    if (created) cycles = [created];
  }
  const active = cycleId
    ? cycles.find((c) => c.id === cycleId) ?? cycles[0] ?? null
    : cycles.find((c) => c.status === "open") ?? cycles[0] ?? null;
  const [reviews, entitlements] = await Promise.all([
    active ? listReviewsForCycle(active.id) : Promise.resolve([]),
    listTesterDiscountEntitlements(),
  ]);

  return jsonOk(request, {
    frameworks: SUBJECT_FRAMEWORKS,
    laws: PERFORMANCE_LAWS_GLOBAL,
    discount_ladder: TESTER_DISCOUNT_LADDER,
    ladder_version: TESTER_DISCOUNT_LADDER_VERSION,
    cycles,
    active_cycle_id: active?.id ?? null,
    reviews,
    entitlements,
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: {
    action?: string;
    label?: string;
    starts_on?: string;
    ends_on?: string;
    notes?: string | null;
    cycle_id?: string;
    subject_kind?: string;
    subject_key?: string;
    subject_label?: string | null;
    band?: string | null;
    checklist?: Record<string, boolean>;
    submission?: Record<string, string>;
    calibrated?: boolean;
    calibrated_by?: string | null;
    record_discount?: boolean;
    care_stage?: string | null;
    reports_this_week?: number;
    hours_logged_minutes_7d?: number;
    open_count?: number;
    status?: string;
    id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim() || "";

  if (action === "create_cycle") {
    const label = body.label?.trim() || "";
    const starts = body.starts_on?.trim() || "";
    const ends = body.ends_on?.trim() || "";
    if (!label || !starts || !ends) {
      return jsonError(request, 400, {
        code: "missing_fields",
        message: "label, starts_on, ends_on required",
      });
    }
    const cycle = await createPerformanceCycle({
      label,
      startsOn: starts,
      endsOn: ends,
      notes: body.notes,
      createdBy: admin.email,
    });
    if (!cycle) {
      return jsonError(request, 502, {
        code: "create_failed",
        message:
          "Could not create cycle. Apply migration 20260715180000_performance_console.sql if missing.",
      });
    }
    return jsonOk(request, { ok: true, cycle });
  }

  if (action === "suggest_tester_band") {
    const band = deriveTesterBand({
      careStage: body.care_stage,
      reportsThisWeek: body.reports_this_week,
      hoursLoggedMinutes7d: body.hours_logged_minutes_7d,
      openCount: body.open_count,
    });
    return jsonOk(request, { ok: true, band });
  }

  if (action === "upsert_review") {
    const kind = body.subject_kind?.trim() as PerformanceSubjectKind;
    const key = body.subject_key?.trim() || "";
    const cycleId = body.cycle_id?.trim() || "";
    if (!cycleId || !key || !KINDS.has(kind)) {
      return jsonError(request, 400, {
        code: "invalid_review",
        message: "cycle_id, subject_kind, subject_key required",
      });
    }
    const bandRaw = body.band;
    const band =
      bandRaw && BANDS.has(bandRaw as PerformanceBand)
        ? (bandRaw as PerformanceBand)
        : bandRaw === null
          ? null
          : undefined;
    const issues = validateReviewPacket({
      kind,
      submission: body.submission,
      checklist: body.checklist,
      calibrated: Boolean(body.calibrated),
      calibratedBy: body.calibrated_by,
      actorEmail: admin.email,
      recordTesterDiscount: Boolean(body.record_discount),
    });
    if (issues.length) {
      return jsonError(request, 400, {
        code: issues[0]!.code,
        message: issues.map((i) => i.message).join(" "),
      });
    }
    const review = await upsertPerformanceReview({
      cycleId,
      subjectKind: kind,
      subjectKey: key,
      subjectLabel: body.subject_label,
      band,
      checklist: body.checklist,
      submission: body.submission,
      calibrated: body.calibrated,
      calibratedBy: body.calibrated_by,
      actor: admin.email,
      recordTesterDiscount: Boolean(body.record_discount),
    });
    if (!review) {
      return jsonError(request, 502, {
        code: "upsert_failed",
        message: "Could not save review",
      });
    }
    return jsonOk(request, { ok: true, review });
  }

  if (action === "set_cycle_status") {
    const id = body.cycle_id?.trim() || "";
    const status = body.status as "open" | "calibrating" | "closed" | undefined;
    if (!id || !status || !["open", "calibrating", "closed"].includes(status)) {
      return jsonError(request, 400, {
        code: "invalid_status",
        message: "cycle_id and status required",
      });
    }
    const cycle = await updatePerformanceCycleStatus({ id, status });
    if (!cycle) {
      return jsonError(request, 502, {
        code: "status_failed",
        message: "Could not update cycle",
      });
    }
    return jsonOk(request, { ok: true, cycle });
  }

  if (action === "delete_review") {
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const ok = await deletePerformanceReview(id);
    if (!ok) {
      return jsonError(request, 502, {
        code: "delete_failed",
        message: "Could not delete review",
      });
    }
    return jsonOk(request, { ok: true });
  }

  return jsonError(request, 400, { code: "invalid_action", message: "Unknown action" });
}
