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
  status: "confirmed" | "cancelled";
  booking_kind: "intro" | "office" | "careers_interview" | "head_lead_screen";
  member_user_id: string | null;
  created_at: string;
};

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

/**
 * Shared booking path for /beta and /join-beta.
 * Uses the same confirmed pool + unique (host, starts_at) so slots cannot double-book.
 */
export async function createIntroBooking(params: {
  applicantEmail: string;
  startsAt: string;
  bookingKind?: BetaIntroBookingRow["booking_kind"];
}): Promise<
  | { ok: true; booking: BetaIntroBookingRow }
  | { ok: false; reason: "not_configured" | "slot_unavailable" | "invalid_slot" }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const config = getBetaIntroSchedulerConfig();
  if (!config.hosts.length) return { ok: false, reason: "not_configured" };

  const startsAt = new Date(params.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, reason: "invalid_slot" };
  }

  const startsIso = startsAt.toISOString();
  const endsAt = new Date(startsAt.getTime() + config.slotMinutes * 60 * 1000);
  const applicantEmail = params.applicantEmail.trim().toLowerCase();
  const bookingKind = params.bookingKind ?? "intro";

  const existing = await listConfirmedIntroBookings(new Date().toISOString());
  if (!existing) return { ok: false, reason: "not_configured" };

  // Reject if this exact start is already taken by any host (shared calendar).
  if (existing.some((b) => b.starts_at === startsIso)) {
    return { ok: false, reason: "slot_unavailable" };
  }

  // Also require the slot to still appear in the open list (business hours + lead time).
  // Wide horizon so /beta (this week) and /join-beta (next week) share one conflict pool.
  const open = listAvailableIntroSlots(
    existing.map((b) => ({ host_email: b.host_email, starts_at: b.starts_at })),
    new Date(),
    { startOffsetDays: 0, horizonDays: Math.max(21, config.horizonDays + 14) },
  );
  if (!open.some((s) => s.startsAt === startsIso)) {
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
      applicant_email: applicantEmail,
      status: "confirmed",
      booking_kind: bookingKind,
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

/**
 * Resolve a kickoff for application submit.
 * Prefers an existing confirmed booking id; otherwise creates one from startsAt
 * (slot is held/removed only at submit — not when the applicant first picks a time).
 * Retries reuse an existing booking for the same email + start time.
 */
export async function confirmIntroBookingOnSubmit(params: {
  applicantEmail: string;
  bookingId?: string | null;
  startsAt?: string | null;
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
  const email = params.applicantEmail.trim().toLowerCase();
  const bookingId = params.bookingId?.trim() || "";
  const startsAtRaw = params.startsAt?.trim() || "";
  const startsIso = startsAtRaw ? new Date(startsAtRaw).toISOString() : "";

  if (bookingId) {
    const existing = await getIntroBookingById(bookingId);
    if (existing?.status === "confirmed") {
      if (existing.applicant_email.toLowerCase() !== email) {
        return { ok: false, reason: "booking_email_mismatch" };
      }
      return { ok: true, booking: existing, created: false };
    }
  }

  if (!startsAtRaw || Number.isNaN(new Date(startsAtRaw).getTime())) {
    return { ok: false, reason: bookingId ? "invalid_booking" : "kickoff_required" };
  }

  // Same applicant already confirmed this slot on a prior submit attempt.
  const existingForSlot = await listConfirmedIntroBookings(startsIso);
  if (existingForSlot) {
    const mine = existingForSlot.find(
      (b) =>
        b.starts_at === startsIso &&
        b.applicant_email.toLowerCase() === email &&
        b.status === "confirmed",
    );
    if (mine) return { ok: true, booking: mine, created: false };
  }

  const created = await createIntroBooking({
    applicantEmail: email,
    startsAt: startsAtRaw,
  });
  if (!created.ok) return { ok: false, reason: created.reason };
  return { ok: true, booking: created.booking, created: true };
}

export async function cancelIntroBooking(params: {
  bookingId: string;
  applicantEmail: string;
}): Promise<{ ok: true } | { ok: false; reason: "not_found" | "not_configured" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.applicantEmail.trim().toLowerCase();
  const { data, error } = await admin
    .from("beta_intro_bookings")
    .update({ status: "cancelled" })
    .eq("id", params.bookingId)
    .eq("applicant_email", email)
    .eq("status", "confirmed")
    .select("id");

  if (error) throw new Error(error.message);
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

  const startsAt = new Date(params.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, reason: "invalid_slot" };
  }

  const endsAt = new Date(startsAt.getTime() + config.slotMinutes * 60 * 1000);
  const memberEmail = params.memberEmail.trim().toLowerCase();

  const existing = await listConfirmedIntroBookings(new Date().toISOString());
  if (!existing) return { ok: false, reason: "not_configured" };

  const startsIso = startsAt.toISOString();
  if (existing.some((b) => b.starts_at === startsIso)) {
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
    .update({ status: "cancelled" })
    .eq("id", params.bookingId)
    .eq("booking_kind", "office")
    .eq("status", "confirmed")
    .or(`member_user_id.eq.${params.memberUserId},applicant_email.eq.${email}`)
    .select("id");

  if (error) throw new Error(error.message);
  if (!data?.length) return { ok: false, reason: "not_found" };
  return { ok: true };
}
