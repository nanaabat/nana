import { env } from "@/config/env";
import type { BetaIntroBookingRow } from "@/lib/db/beta-intro-bookings";
import {
  cancelIntroBooking,
  createIntroBooking,
  getIntroBookingById,
  listBlockingIntroBookings,
  promoteHoldToConfirmed,
  releaseExpiredHolds,
  upsertIntroHold,
} from "@/lib/db/beta-intro-bookings";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import {
  listAvailableIntroSlots,
  type BetaIntroSlot,
} from "@/lib/scheduling/beta-intro-slots";

const RELEASE_HOLDS_TIMEOUT_MS = 4_000;
const LIST_BLOCKING_TIMEOUT_MS = 8_000;

/**
 * Shared Slot Service for /beta, /join-beta, /careers, /contact-sales, lounge.
 *
 * list → only free times (excludes active holds + confirmed)
 * hold → soft-reserve on pick (TTL); removes slot from every picker
 * confirm → promote hold (or create confirmed) on apply/book
 * release → change time / abandon / expire
 */

export type SlotBookingKind = BetaIntroBookingRow["booking_kind"];

export type SlotServiceBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  hostEmail: string;
  status: BetaIntroBookingRow["status"];
  holdExpiresAt: string | null;
};

function holdMinutes(): number {
  const n = Number.parseInt(env.ESI_BETA_SLOT_HOLD_MINUTES ?? "", 10);
  // Default 20m so applicants can finish the multi-step join form without losing the slot.
  if (Number.isFinite(n) && n >= 2 && n <= 60) return n;
  return 20;
}

export function getSlotHoldTtlMs(): number {
  return holdMinutes() * 60 * 1000;
}

function toPublic(booking: BetaIntroBookingRow): SlotServiceBooking {
  return {
    id: booking.id,
    startsAt: booking.starts_at,
    endsAt: booking.ends_at,
    hostEmail: booking.host_email,
    status: booking.status,
    holdExpiresAt: booking.hold_expires_at,
  };
}

/** Lazy-expire holds, then return bookings that block availability. */
export async function loadBlockingBookings(fromIso?: string): Promise<BetaIntroBookingRow[]> {
  await withSupabaseTimeout(
    "slot-service.releaseExpiredHolds",
    releaseExpiredHolds(),
    RELEASE_HOLDS_TIMEOUT_MS,
  ).catch((err) => {
    console.error("[slot-service] releaseExpiredHolds failed:", err);
  });
  try {
    const rows = await withSupabaseTimeout(
      "slot-service.listBlockingIntroBookings",
      listBlockingIntroBookings(fromIso ?? new Date().toISOString()),
      LIST_BLOCKING_TIMEOUT_MS,
    );
    return rows ?? [];
  } catch (err) {
    console.error("[slot-service] listBlockingIntroBookings failed:", err);
    return [];
  }
}

export async function listOpenSlots(options?: {
  startOffsetDays?: number;
  horizonDays?: number;
}): Promise<
  | { ok: true; slots: BetaIntroSlot[] }
  | { ok: false; reason: "not_configured" }
> {
  if (!isBetaIntroSchedulerConfigured()) {
    return { ok: false, reason: "not_configured" };
  }

  const blocking = await loadBlockingBookings();
  const slots = listAvailableIntroSlots(
    blocking.map((b) => ({
      host_email: b.host_email,
      starts_at: b.starts_at,
      ends_at: b.ends_at,
    })),
    new Date(),
    {
      startOffsetDays: options?.startOffsetDays ?? 0,
      ...(options?.horizonDays != null ? { horizonDays: options.horizonDays } : {}),
    },
  );
  return { ok: true, slots };
}

export async function holdSlot(params: {
  applicantEmail: string;
  startsAt: string;
  bookingKind?: SlotBookingKind;
  durationMinutes?: number;
  /** Prior hold id to release when changing time. */
  previousHoldId?: string | null;
}): Promise<
  | { ok: true; booking: SlotServiceBooking }
  | { ok: false; reason: "not_configured" | "slot_unavailable" | "invalid_slot" }
> {
  if (!isBetaIntroSchedulerConfigured()) {
    return { ok: false, reason: "not_configured" };
  }

  const email = params.applicantEmail.trim().toLowerCase();
  const previousHoldId = params.previousHoldId?.trim() || "";
  if (previousHoldId) {
    await cancelIntroBooking({ bookingId: previousHoldId, applicantEmail: email }).catch(
      () => undefined,
    );
  }

  const result = await upsertIntroHold({
    applicantEmail: email,
    startsAt: params.startsAt,
    bookingKind: params.bookingKind ?? "intro",
    durationMinutes: params.durationMinutes,
    ttlMs: getSlotHoldTtlMs(),
  });
  if (!result.ok) return result;
  return { ok: true, booking: toPublic(result.booking) };
}

export async function releaseSlot(params: {
  bookingId: string;
  applicantEmail: string;
}): Promise<{ ok: true } | { ok: false; reason: "not_found" | "not_configured" }> {
  return cancelIntroBooking(params);
}

/**
 * Confirm a held (or already confirmed) slot for application submit.
 * Expired holds fall back to creating/confirming via startsAt when provided.
 */
export async function confirmSlotOnSubmit(params: {
  applicantEmail: string;
  bookingId?: string | null;
  startsAt?: string | null;
  bookingKind?: SlotBookingKind;
}): Promise<
  | { ok: true; booking: SlotServiceBooking; created: boolean }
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

  await releaseExpiredHolds().catch(() => undefined);

  if (bookingId) {
    const existing = await getIntroBookingById(bookingId);
    if (!existing) {
      // Stale id — try startsAt below.
    } else if (existing.applicant_email.toLowerCase() !== email) {
      return { ok: false, reason: "booking_email_mismatch" };
    } else if (existing.status === "confirmed") {
      return { ok: true, booking: toPublic(existing), created: false };
    } else if (existing.status === "hold") {
      const expires = existing.hold_expires_at
        ? new Date(existing.hold_expires_at).getTime()
        : Number.POSITIVE_INFINITY;
      if (expires > Date.now()) {
        const promoted = await promoteHoldToConfirmed(
          bookingId,
          email,
          params.bookingKind,
        );
        if (promoted.ok) {
          return { ok: true, booking: toPublic(promoted.booking), created: false };
        }
        if (promoted.reason !== "slot_unavailable" && promoted.reason !== "invalid_booking") {
          return { ok: false, reason: promoted.reason };
        }
        // Fall through to startsAt recreate.
      } else {
        await cancelIntroBooking({ bookingId, applicantEmail: email }).catch(() => undefined);
      }
    } else if (existing.status === "cancelled" && startsAtRaw) {
      // Stale client id after a re-hold — recover via startsAt below.
    }
  }

  if (!startsAtRaw || Number.isNaN(new Date(startsAtRaw).getTime())) {
    return { ok: false, reason: bookingId ? "slot_unavailable" : "kickoff_required" };
  }

  const created = await createIntroBooking({
    applicantEmail: email,
    startsAt: startsAtRaw,
    bookingKind: params.bookingKind ?? "intro",
  });
  if (!created.ok) return { ok: false, reason: created.reason };
  return { ok: true, booking: toPublic(created.booking), created: true };
}
