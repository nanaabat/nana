import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  discountForBand,
  TESTER_DISCOUNT_LADDER_VERSION,
  type PerformanceBand,
  type PerformanceSubjectKind,
} from "@/lib/performance/frameworks";

export type PerformanceCycle = {
  id: string;
  label: string;
  starts_on: string;
  ends_on: string;
  status: "open" | "calibrating" | "closed";
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PerformanceReview = {
  id: string;
  cycle_id: string;
  subject_kind: PerformanceSubjectKind;
  subject_key: string;
  subject_label: string | null;
  band: PerformanceBand | null;
  checklist: Record<string, boolean>;
  submission: Record<string, string>;
  discount_percent: number | null;
  calibrated: boolean;
  calibrated_by: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

function mapCycle(raw: Record<string, unknown>): PerformanceCycle {
  const statusRaw = String(raw.status ?? "open");
  const status =
    statusRaw === "calibrating" || statusRaw === "closed" ? statusRaw : "open";
  return {
    id: String(raw.id),
    label: String(raw.label),
    starts_on: String(raw.starts_on).slice(0, 10),
    ends_on: String(raw.ends_on).slice(0, 10),
    status,
    notes: (raw.notes as string | null) ?? null,
    created_by: (raw.created_by as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

function mapReview(raw: Record<string, unknown>): PerformanceReview {
  const checklist =
    raw.checklist && typeof raw.checklist === "object" && !Array.isArray(raw.checklist)
      ? (raw.checklist as Record<string, boolean>)
      : {};
  const submission =
    raw.submission && typeof raw.submission === "object" && !Array.isArray(raw.submission)
      ? Object.fromEntries(
          Object.entries(raw.submission as Record<string, unknown>).map(([k, v]) => [
            k,
            String(v ?? ""),
          ]),
        )
      : {};
  const bandRaw = raw.band ? String(raw.band) : null;
  const band =
    bandRaw === "needs_focus" ||
    bandRaw === "developing" ||
    bandRaw === "strong" ||
    bandRaw === "exceptional"
      ? bandRaw
      : null;
  return {
    id: String(raw.id),
    cycle_id: String(raw.cycle_id),
    subject_kind: String(raw.subject_kind) as PerformanceSubjectKind,
    subject_key: String(raw.subject_key),
    subject_label: (raw.subject_label as string | null) ?? null,
    band,
    checklist,
    submission,
    discount_percent:
      raw.discount_percent == null ? null : Number(raw.discount_percent),
    calibrated: Boolean(raw.calibrated),
    calibrated_by: (raw.calibrated_by as string | null) ?? null,
    created_by: (raw.created_by as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function listPerformanceCycles(): Promise<PerformanceCycle[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_performance_cycles")
    .select("*")
    .order("starts_on", { ascending: false })
    .limit(50);
  if (error) {
    if (/esi_performance_cycles|relation|does not exist/i.test(error.message)) return [];
    console.error("[performance] list cycles", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapCycle(r as Record<string, unknown>));
}

export async function createPerformanceCycle(input: {
  label: string;
  startsOn: string;
  endsOn: string;
  notes?: string | null;
  createdBy: string;
}): Promise<PerformanceCycle | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_performance_cycles")
    .insert({
      label: input.label.trim().slice(0, 120),
      starts_on: input.startsOn.slice(0, 10),
      ends_on: input.endsOn.slice(0, 10),
      notes: input.notes?.trim() || null,
      created_by: input.createdBy,
      status: "open",
    })
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[performance] create cycle", error.message);
    return null;
  }
  return data ? mapCycle(data as Record<string, unknown>) : null;
}

export async function listReviewsForCycle(
  cycleId: string,
): Promise<PerformanceReview[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_performance_reviews")
    .select("*")
    .eq("cycle_id", cycleId)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) {
    if (/esi_performance_reviews|relation|does not exist/i.test(error.message)) return [];
    console.error("[performance] list reviews", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapReview(r as Record<string, unknown>));
}

export async function upsertPerformanceReview(input: {
  cycleId: string;
  subjectKind: PerformanceSubjectKind;
  subjectKey: string;
  subjectLabel?: string | null;
  band?: PerformanceBand | null;
  checklist?: Record<string, boolean>;
  submission?: Record<string, string>;
  calibrated?: boolean;
  calibratedBy?: string | null;
  actor: string;
  recordTesterDiscount?: boolean;
}): Promise<PerformanceReview | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const discount =
    input.subjectKind === "tester" && input.band
      ? discountForBand(input.band).discountPercent
      : null;

  const calibratedBy =
    input.calibrated && input.calibratedBy?.trim()
      ? input.calibratedBy.trim().toLowerCase()
      : input.calibrated === false
        ? null
        : undefined;

  const { data: existing } = await admin
    .from("esi_performance_reviews")
    .select("id")
    .eq("cycle_id", input.cycleId)
    .eq("subject_kind", input.subjectKind)
    .eq("subject_key", input.subjectKey.trim().toLowerCase())
    .maybeSingle();

  const patch: Record<string, unknown> = {
    updated_by: input.actor,
    updated_at: new Date().toISOString(),
  };
  if (input.subjectLabel !== undefined) patch.subject_label = input.subjectLabel;
  if (input.band !== undefined) {
    patch.band = input.band;
    patch.discount_percent = discount;
  }
  if (input.checklist !== undefined) patch.checklist = input.checklist;
  if (input.submission !== undefined) patch.submission = input.submission;
  if (input.calibrated !== undefined) patch.calibrated = input.calibrated;
  if (calibratedBy !== undefined) patch.calibrated_by = calibratedBy;

  let row: Record<string, unknown> | null = null;
  if (existing?.id) {
    const { data, error } = await admin
      .from("esi_performance_reviews")
      .update(patch)
      .eq("id", existing.id)
      .select("*")
      .maybeSingle();
    if (error) {
      console.error("[performance] update review", error.message);
      return null;
    }
    row = data as Record<string, unknown> | null;
  } else {
    const { data, error } = await admin
      .from("esi_performance_reviews")
      .insert({
        cycle_id: input.cycleId,
        subject_kind: input.subjectKind,
        subject_key: input.subjectKey.trim().toLowerCase(),
        subject_label: input.subjectLabel ?? null,
        band: input.band ?? null,
        checklist: input.checklist ?? {},
        submission: input.submission ?? {},
        discount_percent: discount,
        calibrated: Boolean(input.calibrated),
        calibrated_by: calibratedBy ?? null,
        created_by: input.actor,
        updated_by: input.actor,
      })
      .select("*")
      .maybeSingle();
    if (error) {
      console.error("[performance] insert review", error.message);
      return null;
    }
    row = data as Record<string, unknown> | null;
  }

  if (!row) return null;
  const review = mapReview(row);

  if (
    input.recordTesterDiscount &&
    input.subjectKind === "tester" &&
    review.calibrated &&
    review.band &&
    review.discount_percent != null &&
    review.discount_percent > 0
  ) {
    await admin.from("esi_tester_discount_entitlements").insert({
      email: review.subject_key,
      cycle_id: review.cycle_id,
      review_id: review.id,
      band: review.band,
      discount_percent: review.discount_percent,
      ladder_version: TESTER_DISCOUNT_LADDER_VERSION,
      status: "earned",
      notes: `Recorded from Performance console · ${TESTER_DISCOUNT_LADDER_VERSION}`,
    });
  }

  return review;
}

export async function listTesterDiscountEntitlements(limit = 100): Promise<
  Array<{
    id: string;
    email: string;
    band: string;
    discount_percent: number;
    status: string;
    cycle_id: string | null;
    created_at: string;
  }>
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_tester_discount_entitlements")
    .select("id, email, band, discount_percent, status, cycle_id, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (/esi_tester_discount_entitlements|relation|does not exist/i.test(error.message)) {
      return [];
    }
    console.error("[performance] list entitlements", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    id: String(r.id),
    email: String(r.email),
    band: String(r.band),
    discount_percent: Number(r.discount_percent),
    status: String(r.status),
    cycle_id: (r.cycle_id as string | null) ?? null,
    created_at: String(r.created_at),
  }));
}

export async function updatePerformanceCycleStatus(input: {
  id: string;
  status: "open" | "calibrating" | "closed";
}): Promise<PerformanceCycle | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_performance_cycles")
    .update({ status: input.status, updated_at: new Date().toISOString() })
    .eq("id", input.id)
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[performance] update cycle", error.message);
    return null;
  }
  return data ? mapCycle(data as Record<string, unknown>) : null;
}

export async function deletePerformanceReview(id: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { error } = await admin.from("esi_performance_reviews").delete().eq("id", id);
  if (error) {
    console.error("[performance] delete review", error.message);
    return false;
  }
  return true;
}

/** Ensure at least one open cycle exists for the current quarter. */
export async function ensureDefaultPerformanceCycle(
  createdBy: string,
): Promise<PerformanceCycle | null> {
  const cycles = await listPerformanceCycles();
  const open = cycles.find((c) => c.status === "open");
  if (open) return open;
  if (cycles[0]) return cycles[0];

  const now = new Date();
  const y = now.getUTCFullYear();
  const q = Math.floor(now.getUTCMonth() / 3) + 1;
  const startMonth = (q - 1) * 3;
  const starts = new Date(Date.UTC(y, startMonth, 1));
  const ends = new Date(Date.UTC(y, startMonth + 3, 0));
  const pad = (n: number) => String(n).padStart(2, "0");
  return createPerformanceCycle({
    label: `${y} Q${q}`,
    startsOn: `${starts.getUTCFullYear()}-${pad(starts.getUTCMonth() + 1)}-${pad(starts.getUTCDate())}`,
    endsOn: `${ends.getUTCFullYear()}-${pad(ends.getUTCMonth() + 1)}-${pad(ends.getUTCDate())}`,
    notes: "Auto-opened by Performance console",
    createdBy,
  });
}
