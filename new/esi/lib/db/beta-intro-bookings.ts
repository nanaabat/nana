import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getBetaIntroSchedulerConfig } from "@/lib/scheduling/beta-intro-config";
import {
  listAvailableIntroSlots,
  resolveHostForSlot,
} from "@/lib/scheduling/beta-intro-slots";

export type BetaIntroBookingRow = {
  id: string;
  host_email: string;
  starts_at: string;
  ends_at: string;
  applicant_email: string;
  status: "hold" | "confirmed" | "cancelled";
  hold_expires_at: string | null;
  booking_kind:
    | "intro"
    | "office"
    | "careers_interview"
    | "head_lead_screen"
    | "sales_demo"
    | "ops_block";
  member_user_id: string | null;
  created_at: string;
};

type BlockingRow = Pick<
  BetaIntroBookingRow,
  "id" | "host_email" | "starts_at" | "ends_at" | "applicant_email" | "status" | "hold_expires_at"
>;

function isActiveHold(row: { status: string; hold_expires_at?: string | null }, nowMs = Date.now()) {
  if (row.status !== "hold") return false;
  if (!row.hold_expires_at) return true;
  return new Date(row.hold_expires_at).getTime() > nowMs;
}

/** Compare timestamptz strings even when one is `…Z` and the other is `…+00:00`. */
function sameInstant(a: string, b: string): boolean {
  const am = new Date(a).getTime();
  const bm = new Date(b).getTime();
  return Number.isFinite(am) && Number.isFinite(bm) && am === bm;
}

/** Confirmed bookings only (admin calendar, legacy callers). */
export async function listConfirmedIntroBookings(
  from?: string
): Promise<BetaIntroBookingRow[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  let query = admin
    .from("beta_intro_bookings")
    .select("*")
    .eq("status", "confirmed")
    .order("starts_at", { ascending: true });

  if (from) {
    query = query.gte("starts_at", from);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as BetaIntroBookingRow[];
}

/**
 * Bookings that remove a time from every public picker: confirmed + non-expired holds.
 * Lazily ignores expired holds (caller should also run releaseExpiredHolds).
 */
export async function listBlockingIntroBookings(
  from?: string
): Promise<BetaIntroBookingRow[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  let query = admin
    .from("beta_intro_bookings")
    .select("*")
    .in("status", ["confirmed", "hold"])
    .order("starts_at", { ascending: true });

  if (from) {
    query = query.gte("starts_at", from);
  }

  const { data, error } = await query;
  if (error) {
    // Pre-migration: status check may not allow 'hold' yet — fall back to confirmed.
    if (/hold|status|check/i.test(error.message)) {
      return listConfirmedIntroBookings(from);
    }
    throw new Error(error.message);
  }

  const nowMs = Date.now();
  return ((data ?? []) as BetaIntroBookingRow[]).filter(
    (row) => row.status === "confirmed" || isActiveHold(row, nowMs),
  );
}

export async function getIntroBookingById(id: string): Promise<BetaIntroBookingRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("beta_intro_bookings")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as BetaIntroBookingRow | null) ?? null;
}

/** Mark expired holds as cancelled so the slot reappears. */
export async function releaseExpiredHolds(): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;

  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("beta_intro_bookings")
    .update({ status: "cancelled", hold_expires_at: null })
    .eq("status", "hold")
    .lt("hold_expires_at", nowIso)
    .select("id");

  if (error) {
    if (/hold|hold_expires_at|status|check/i.test(error.message)) return 0;
    throw new Error(error.message);
  }
  return data?.length ?? 0;
}

async function resolveOpenHost(params: {
  startsIso: string;
  endMs: number;
  startMs: number;
  bookingKind: BetaIntroBookingRow["booking_kind"];
  durationMinutes: number;
  existing: BlockingRow[];
}): Promise<string | null> {
  const { startsIso, endMs, startMs, bookingKind, durationMinutes, existing } = params;

  const overlapsExisting = existing.some((b) => {
    const bStart = new Date(b.starts_at).getTime();
    const rawEnd = new Date(b.ends_at).getTime();
    const bEnd = Number.isFinite(rawEnd)
      ? rawEnd
      : bStart + getBetaIntroSchedulerConfig().slotMinutes * 60 * 1000;
    return startMs < bEnd && endMs > bStart;
  });
  if (overlapsExisting) return null;

  if (bookingKind === "careers_interview" && durationMinutes !== getBetaIntroSchedulerConfig().slotMinutes) {
    const { listAvailableCareersInterviewSlots } = await import(
      "@/lib/scheduling/careers-interview"
    );
    const open = listAvailableCareersInterviewSlots(
      existing.map((b) => ({
        host_email: b.host_email,
        starts_at: b.starts_at,
        ends_at: b.ends_at,
      })),
      new Date(),
      {
        startOffsetDays: 0,
        horizonDays: Math.max(21, getBetaIntroSchedulerConfig().horizonDays + 14),
        durationMinutes,
      },
    );
    return open.find((s) => s.startsAt === startsIso)?.hostEmail ?? null;
  }

  const config = getBetaIntroSchedulerConfig();
  const open = listAvailableIntroSlots(
    existing.map((b) => ({
      host_email: b.host_email,
      starts_at: b.starts_at,
      ends_at: b.ends_at,
    })),
    new Date(),
    { startOffsetDays: 0, horizonDays: Math.max(21, config.horizonDays + 14) },
  );
  if (!open.some((s) => s.startsAt === startsIso)) return null;
  return resolveHostForSlot(
    startsIso,
    existing.map((b) => ({
      host_email: b.host_email,
      starts_at: b.starts_at,
      ends_at: b.ends_at,
    })),
  );
}

type HoldFailReason = "not_configured" | "slot_unavailable" | "invalid_slot";

/**
 * Reclaim a cancelled row that still occupies a forever-unique (host, starts_at)
 * constraint from older schemas. Converts it into an active hold/confirmed row.
 */
async function reclaimCancelledSlot(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  params: {
    hostEmail: string;
    startsIso: string;
    endsIso: string;
    applicantEmail: string;
    bookingKind: BetaIntroBookingRow["booking_kind"];
    status: "hold" | "confirmed";
    holdExpiresAt: string | null;
  },
): Promise<BetaIntroBookingRow | null> {
  const { data: existing } = await admin
    .from("beta_intro_bookings")
    .select("*")
    .eq("host_email", params.hostEmail)
    .eq("starts_at", params.startsIso)
    .maybeSingle();

  if (!existing) return null;
  if (existing.status !== "cancelled") {
    if (
      (existing.status === "hold" || existing.status === "confirmed") &&
      String(existing.applicant_email || "").toLowerCase() === params.applicantEmail
    ) {
      return existing as BetaIntroBookingRow;
    }
    return null;
  }

  const patch: Record<string, unknown> = {
    ends_at: params.endsIso,
    applicant_email: params.applicantEmail,
    status: params.status,
    booking_kind: params.bookingKind,
    hold_expires_at: params.holdExpiresAt,
  };

  let { data, error } = await admin
    .from("beta_intro_bookings")
    .update(patch)
    .eq("id", existing.id)
    .eq("status", "cancelled")
    .select("*")
    .maybeSingle();

  if (error && /hold_expires_at/i.test(error.message)) {
    delete patch.hold_expires_at;
    const retry = await admin
      .from("beta_intro_bookings")
      .update(patch)
      .eq("id", existing.id)
      .eq("status", "cancelled")
      .select("*")
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  // Older schemas may reject status=hold — reclaim as confirmed instead.
  if (error && params.status === "hold" && /hold|status|check/i.test(error.message)) {
    const retry = await admin
      .from("beta_intro_bookings")
      .update({
        ends_at: params.endsIso,
        applicant_email: params.applicantEmail,
        status: "confirmed",
        booking_kind: params.bookingKind,
      })
      .eq("id", existing.id)
      .eq("status", "cancelled")
      .select("*")
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    if (error) console.error("[reclaimCancelledSlot]", error.message);
    return null;
  }
  return data as BetaIntroBookingRow;
}

async function insertActiveSlot(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  params: {
    hostEmail: string;
    startsIso: string;
    endsIso: string;
    applicantEmail: string;
    bookingKind: BetaIntroBookingRow["booking_kind"];
    status: "hold" | "confirmed";
    holdExpiresAt: string | null;
  },
): Promise<
  | { ok: true; booking: BetaIntroBookingRow }
  | { ok: false; duplicate: boolean; schema: boolean; message: string }
> {
  const payload: Record<string, unknown> = {
    host_email: params.hostEmail,
    starts_at: params.startsIso,
    ends_at: params.endsIso,
    applicant_email: params.applicantEmail,
    status: params.status,
    booking_kind: params.bookingKind,
  };
  if (params.status === "hold" || params.holdExpiresAt !== null) {
    payload.hold_expires_at = params.holdExpiresAt;
  } else {
    payload.hold_expires_at = null;
  }

  let { data, error } = await admin
    .from("beta_intro_bookings")
    .insert(payload)
    .select("*")
    .single();

  if (error && /hold_expires_at/i.test(error.message)) {
    delete payload.hold_expires_at;
    const retry = await admin
      .from("beta_intro_bookings")
      .insert(payload)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (!error && data) {
    return { ok: true, booking: data as BetaIntroBookingRow };
  }

  const message = error?.message ?? "unknown";
  return {
    ok: false,
    duplicate: /duplicate|unique/i.test(message),
    schema: /hold|hold_expires_at|status|check|booking_kind/i.test(message),
    message,
  };
}

async function ownActiveAtSlot(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  params: { hostEmail: string; startsIso: string; applicantEmail: string },
): Promise<BetaIntroBookingRow | null> {
  const { data } = await admin
    .from("beta_intro_bookings")
    .select("*")
    .eq("host_email", params.hostEmail)
    .eq("starts_at", params.startsIso)
    .eq("applicant_email", params.applicantEmail)
    .in("status", ["hold", "confirmed"])
    .maybeSingle();
  return (data as BetaIntroBookingRow | null) ?? null;
}

/**
 * Soft-hold a slot so every surface's picker drops it until TTL expires or confirm/release.
 * Falls back to confirmed reserve + cancelled-row reclaim when older schemas reject status=hold
 * or keep a forever-unique on cancelled rows.
 */
export async function upsertIntroHold(params: {
  applicantEmail: string;
  startsAt: string;
  bookingKind?: BetaIntroBookingRow["booking_kind"];
  durationMinutes?: number;
  ttlMs: number;
}): Promise<
  | { ok: true; booking: BetaIntroBookingRow }
  | { ok: false; reason: HoldFailReason }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const config = getBetaIntroSchedulerConfig();
  if (!config.hosts.length) return { ok: false, reason: "not_configured" };

  await releaseExpiredHolds().catch(() => undefined);

  const startsAt = new Date(params.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, reason: "invalid_slot" };
  }

  const durationMinutes = Math.max(
    15,
    Math.min(480, params.durationMinutes ?? config.slotMinutes),
  );
  const startsIso = startsAt.toISOString();
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);
  const endsIso = endsAt.toISOString();
  const applicantEmail = params.applicantEmail.trim().toLowerCase();
  const bookingKind = params.bookingKind ?? "intro";
  const holdExpiresAt = new Date(Date.now() + Math.max(60_000, params.ttlMs)).toISOString();

  const existing = await listBlockingIntroBookings(new Date().toISOString());
  if (!existing) return { ok: false, reason: "not_configured" };

  // Same applicant already owns this start (hold or confirmed soft-reserve): refresh / reuse.
  const mine = existing.find(
    (b) =>
      sameInstant(b.starts_at, startsIso) &&
      b.applicant_email.toLowerCase() === applicantEmail &&
      (b.status === "hold" || b.status === "confirmed"),
  );
  if (mine) {
    if (mine.status === "confirmed") {
      await admin
        .from("beta_intro_bookings")
        .update({ status: "cancelled", hold_expires_at: null })
        .eq("applicant_email", applicantEmail)
        .eq("status", "hold")
        .neq("id", mine.id);
      return { ok: true, booking: mine };
    }
    const { data, error } = await admin
      .from("beta_intro_bookings")
      .update({ hold_expires_at: holdExpiresAt, booking_kind: bookingKind })
      .eq("id", mine.id)
      .eq("status", "hold")
      .select("*")
      .single();
    if (error) {
      console.error("[upsertIntroHold] refresh", error.message);
      // Column missing — still return the existing hold row.
      if (/hold_expires_at/i.test(error.message)) {
        return { ok: true, booking: mine };
      }
      return { ok: false, reason: "slot_unavailable" };
    }
    await admin
      .from("beta_intro_bookings")
      .update({ status: "cancelled", hold_expires_at: null })
      .eq("applicant_email", applicantEmail)
      .eq("status", "hold")
      .neq("id", mine.id);
    return { ok: true, booking: data as BetaIntroBookingRow };
  }

  // Change-time: release prior soft holds for this applicant before claiming a new slot.
  {
    const cancelPrior = await admin
      .from("beta_intro_bookings")
      .update({ status: "cancelled", hold_expires_at: null })
      .eq("applicant_email", applicantEmail)
      .eq("status", "hold");
    if (cancelPrior.error && /hold_expires_at/i.test(cancelPrior.error.message)) {
      await admin
        .from("beta_intro_bookings")
        .update({ status: "cancelled" })
        .eq("applicant_email", applicantEmail)
        .eq("status", "hold");
    }
  }

  const blocking = (await listBlockingIntroBookings(new Date().toISOString())) ?? existing;
  const hostEmail = await resolveOpenHost({
    startsIso,
    startMs: startsAt.getTime(),
    endMs: endsAt.getTime(),
    bookingKind,
    durationMinutes,
    existing: blocking,
  });
  if (!hostEmail) return { ok: false, reason: "slot_unavailable" };

  const base = {
    hostEmail,
    startsIso,
    endsIso,
    applicantEmail,
    bookingKind,
  };

  // 1) Preferred: soft hold
  const soft = await insertActiveSlot(admin, {
    ...base,
    status: "hold",
    holdExpiresAt,
  });
  if (soft.ok) return soft;

  if (soft.duplicate) {
    const reclaimed = await reclaimCancelledSlot(admin, {
      ...base,
      status: "hold",
      holdExpiresAt,
    });
    if (reclaimed) return { ok: true, booking: reclaimed };

    const own = await ownActiveAtSlot(admin, { hostEmail, startsIso, applicantEmail });
    if (own) return { ok: true, booking: own };

    console.error("[upsertIntroHold] duplicate without reclaim", soft.message);
    return { ok: false, reason: "slot_unavailable" };
  }

  // 2) Schema cannot store status=hold — reserve as confirmed (hard hold until submit/cancel).
  if (soft.schema) {
    console.warn(
      "[upsertIntroHold] soft-hold schema unavailable; using confirmed reserve",
      soft.message,
    );
    const hard = await insertActiveSlot(admin, {
      ...base,
      status: "confirmed",
      holdExpiresAt: null,
    });
    if (hard.ok) return hard;

    if (hard.duplicate) {
      const reclaimed = await reclaimCancelledSlot(admin, {
        ...base,
        status: "confirmed",
        holdExpiresAt: null,
      });
      if (reclaimed) return { ok: true, booking: reclaimed };

      const own = await ownActiveAtSlot(admin, { hostEmail, startsIso, applicantEmail });
      if (own) return { ok: true, booking: own };
    }

    console.error("[upsertIntroHold] confirmed fallback failed", hard.message);
    return { ok: false, reason: "slot_unavailable" };
  }

  console.error("[upsertIntroHold]", soft.message);
  return { ok: false, reason: "slot_unavailable" };
}

export async function promoteHoldToConfirmed(
  bookingId: string,
  applicantEmail: string,
  bookingKind?: BetaIntroBookingRow["booking_kind"],
): Promise<
  | { ok: true; booking: BetaIntroBookingRow }
  | { ok: false; reason: "slot_unavailable" | "invalid_booking" | "not_configured" }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = applicantEmail.trim().toLowerCase();
  const patch: Record<string, unknown> = {
    status: "confirmed",
    hold_expires_at: null,
  };
  if (bookingKind) patch.booking_kind = bookingKind;

  const { data, error } = await admin
    .from("beta_intro_bookings")
    .update(patch)
    .eq("id", bookingId)
    .eq("applicant_email", email)
    .eq("status", "hold")
    .select("*")
    .maybeSingle();

  if (error) {
    if (/hold_expires_at|hold|status|check|booking_kind/i.test(error.message)) {
      console.error("[promoteHoldToConfirmed]", error.message);
      return { ok: false, reason: "not_configured" };
    }
    console.error("[promoteHoldToConfirmed]", error.message);
    return { ok: false, reason: "slot_unavailable" };
  }
  if (!data) return { ok: false, reason: "slot_unavailable" };
  return { ok: true, booking: data as BetaIntroBookingRow };
}

/**
 * Shared booking path for all surfaces.
 * Uses the same blocking pool (hold + confirmed) + unique active (host, starts_at).
 */
export async function createIntroBooking(params: {
  applicantEmail: string;
  startsAt: string;
  bookingKind?: BetaIntroBookingRow["booking_kind"];
  /** Override slot length (e.g. careers first interview = 120). */
  durationMinutes?: number;
}): Promise<
  | { ok: true; booking: BetaIntroBookingRow }
  | { ok: false; reason: "not_configured" | "slot_unavailable" | "invalid_slot" }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const config = getBetaIntroSchedulerConfig();
  if (!config.hosts.length) return { ok: false, reason: "not_configured" };

  await releaseExpiredHolds().catch(() => undefined);

  const startsAt = new Date(params.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, reason: "invalid_slot" };
  }

  const durationMinutes = Math.max(
    15,
    Math.min(480, params.durationMinutes ?? config.slotMinutes),
  );
  const startsIso = startsAt.toISOString();
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);
  const endMs = endsAt.getTime();
  const startMs = startsAt.getTime();
  const applicantEmail = params.applicantEmail.trim().toLowerCase();
  const bookingKind = params.bookingKind ?? "intro";

  const existing = await listBlockingIntroBookings(new Date().toISOString());
  if (!existing) return { ok: false, reason: "not_configured" };

  // Same applicant already confirmed this slot on a prior submit attempt.
  const mineConfirmed = existing.find(
    (b) =>
      sameInstant(b.starts_at, startsIso) &&
      b.applicant_email.toLowerCase() === applicantEmail &&
      b.status === "confirmed",
  );
  if (mineConfirmed) return { ok: true, booking: mineConfirmed };

  // Promote own active hold at this time.
  const mineHold = existing.find(
    (b) =>
      sameInstant(b.starts_at, startsIso) &&
      b.applicant_email.toLowerCase() === applicantEmail &&
      b.status === "hold",
  );
  if (mineHold) {
    const promoted = await promoteHoldToConfirmed(
      mineHold.id,
      applicantEmail,
      bookingKind,
    );
    if (promoted.ok) return promoted;
  }

  const hostEmail = await resolveOpenHost({
    startsIso,
    startMs,
    endMs,
    bookingKind,
    durationMinutes,
    existing,
  });
  if (!hostEmail) return { ok: false, reason: "slot_unavailable" };

  const insertPayload: Record<string, unknown> = {
    host_email: hostEmail,
    starts_at: startsIso,
    ends_at: endsAt.toISOString(),
    applicant_email: applicantEmail,
    status: "confirmed",
    booking_kind: bookingKind,
    hold_expires_at: null,
  };

  let { data, error } = await admin
    .from("beta_intro_bookings")
    .insert(insertPayload)
    .select("*")
    .single();

  // Pre-migration: column missing — confirm without hold_expires_at.
  if (error && /hold_expires_at/i.test(error.message)) {
    delete insertPayload.hold_expires_at;
    const retry = await admin
      .from("beta_intro_bookings")
      .insert(insertPayload)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      const reclaimed = await reclaimCancelledSlot(admin, {
        hostEmail,
        startsIso,
        endsIso: endsAt.toISOString(),
        applicantEmail,
        bookingKind,
        status: "confirmed",
        holdExpiresAt: null,
      });
      if (reclaimed) return { ok: true, booking: reclaimed };

      const own = await ownActiveAtSlot(admin, { hostEmail, startsIso, applicantEmail });
      if (own?.status === "confirmed") return { ok: true, booking: own };

      return { ok: false, reason: "slot_unavailable" };
    }
    console.error("[createIntroBooking]", error.message);
    return { ok: false, reason: "slot_unavailable" };
  }

  return { ok: true, booking: data as BetaIntroBookingRow };
}

/**
 * Resolve a kickoff for application submit.
 * Prefers promoting an existing hold id; otherwise creates a confirmed booking.
 */
export async function confirmIntroBookingOnSubmit(params: {
  applicantEmail: string;
  bookingId?: string | null;
  startsAt?: string | null;
  bookingKind?: BetaIntroBookingRow["booking_kind"];
}): Promise<
  | { ok: true; booking: BetaIntroBookingRow; created: boolean }
  | {
      ok: false;
      reason:
        | "kickoff_required"
        | "invalid_booking"
        | "booking_email_mismatch"
        | "slot_unavailable"
        | "invalid_slot"
        | "not_configured";
    }
> {
  const { confirmSlotOnSubmit } = await import("@/lib/scheduling/slot-service");
  const result = await confirmSlotOnSubmit(params);
  if (!result.ok) return result;
  const full = await getIntroBookingById(result.booking.id);
  if (!full) return { ok: false, reason: "invalid_booking" };
  return { ok: true, booking: full, created: result.created };
}

export async function cancelIntroBooking(params: {
  bookingId: string;
  applicantEmail: string;
}): Promise<{ ok: true } | { ok: false; reason: "not_found" | "not_configured" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.applicantEmail.trim().toLowerCase();
  let { data, error } = await admin
    .from("beta_intro_bookings")
    .update({ status: "cancelled", hold_expires_at: null })
    .eq("id", params.bookingId)
    .eq("applicant_email", email)
    .in("status", ["confirmed", "hold"])
    .select("id");

  if (error && /hold_expires_at/i.test(error.message)) {
    const retry = await admin
      .from("beta_intro_bookings")
      .update({ status: "cancelled" })
      .eq("id", params.bookingId)
      .eq("applicant_email", email)
      .in("status", ["confirmed", "hold"])
      .select("id");
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    if (/hold|hold_expires_at|status|check/i.test(error.message)) {
      return { ok: false, reason: "not_configured" };
    }
    console.error("[cancelIntroBooking]", error.message);
    return { ok: false, reason: "not_found" };
  }
  if (!data?.length) return { ok: false, reason: "not_found" };
  return { ok: true };
}

export async function createOfficeBooking(params: {
  memberUserId: string;
  memberEmail: string;
  startsAt: string;
}): Promise<
  | { ok: true; booking: BetaIntroBookingRow }
  | { ok: false; reason: "not_configured" | "slot_unavailable" | "invalid_slot" }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const config = getBetaIntroSchedulerConfig();
  if (!config.hosts.length) return { ok: false, reason: "not_configured" };

  await releaseExpiredHolds().catch(() => undefined);

  const startsAt = new Date(params.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, reason: "invalid_slot" };
  }

  const endsAt = new Date(startsAt.getTime() + config.slotMinutes * 60 * 1000);
  const memberEmail = params.memberEmail.trim().toLowerCase();

  const existing = await listBlockingIntroBookings(new Date().toISOString());
  if (!existing) return { ok: false, reason: "not_configured" };

  const startsIso = startsAt.toISOString();
  if (existing.some((b) => sameInstant(b.starts_at, startsIso))) {
    return { ok: false, reason: "slot_unavailable" };
  }

  const hostEmail = resolveHostForSlot(startsIso, existing);
  if (!hostEmail) return { ok: false, reason: "slot_unavailable" };

  const { data, error } = await admin
    .from("beta_intro_bookings")
    .insert({
      host_email: hostEmail,
      starts_at: startsIso,
      ends_at: endsAt.toISOString(),
      applicant_email: memberEmail,
      member_user_id: params.memberUserId,
      status: "confirmed",
      booking_kind: "office",
      hold_expires_at: null,
    })
    .select("*")
    .single();

  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      return { ok: false, reason: "slot_unavailable" };
    }
    throw new Error(error.message);
  }

  return { ok: true, booking: data as BetaIntroBookingRow };
}

export async function cancelOfficeBooking(params: {
  bookingId: string;
  memberUserId: string;
  memberEmail: string;
}): Promise<{ ok: true } | { ok: false; reason: "not_found" | "not_configured" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.memberEmail.trim().toLowerCase();
  const { data, error } = await admin
    .from("beta_intro_bookings")
    .update({ status: "cancelled", hold_expires_at: null })
    .eq("id", params.bookingId)
    .eq("booking_kind", "office")
    .eq("status", "confirmed")
    .or(`member_user_id.eq.${params.memberUserId},applicant_email.eq.${email}`)
    .select("id");

  if (error) throw new Error(error.message);
  if (!data?.length) return { ok: false, reason: "not_found" };
  return { ok: true };
}
