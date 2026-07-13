import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { OpsTodoRow } from "@/lib/db/ops-todos";
import { updateOpsTodo } from "@/lib/db/ops-todos";

const OPS_BLOCK_APPLICANT = "ops@tryesi.internal";
const BLOCK_DURATION_MS = 30 * 60 * 1000;

/** Build a timestamptz for a due date + optional HH:MM (America/New_York wall clock). */
export function resolveOpsTodoStartsAt(params: {
  dueOn: string;
  timeEt?: string | null;
  startsAt?: string | null;
}): string {
  if (params.startsAt) {
    const d = new Date(params.startsAt);
    if (Number.isFinite(d.getTime())) return d.toISOString();
  }
  const due = params.dueOn.trim().slice(0, 10);
  const time = (params.timeEt || "09:00").trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  const hh = m ? String(Math.min(23, Number(m[1]))).padStart(2, "0") : "09";
  const mm = m ? m[2] : "00";
  // Fixed offset approximation; calendar display uses ET parts elsewhere.
  const iso = `${due}T${hh}:${mm}:00-04:00`;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) {
    return new Date(`${due}T13:00:00.000Z`).toISOString();
  }
  return d.toISOString();
}

/**
 * Upsert a confirmed ops_block booking for a stored todo that has a due date.
 * Clears / cancels the linked booking when due date is removed.
 */
export async function syncOpsTodoToCalendar(params: {
  todo: OpsTodoRow;
  hostEmail: string;
}): Promise<OpsTodoRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return params.todo;

  const host = params.hostEmail.trim().toLowerCase();
  if (!host) return params.todo;

  if (!params.todo.due_on && !params.todo.starts_at) {
    if (params.todo.calendar_booking_id) {
      await admin
        .from("beta_intro_bookings")
        .update({ status: "cancelled" })
        .eq("id", params.todo.calendar_booking_id)
        .eq("booking_kind", "ops_block");
      return (
        (await updateOpsTodo({
          id: params.todo.id,
          patch: { calendarBookingId: null, startsAt: null },
          updatedBy: host,
        })) ?? params.todo
      );
    }
    return params.todo;
  }

  const startsAt = resolveOpsTodoStartsAt({
    dueOn: params.todo.due_on || params.todo.starts_at!.slice(0, 10),
    startsAt: params.todo.starts_at,
  });
  const endsAt = new Date(new Date(startsAt).getTime() + BLOCK_DURATION_MS).toISOString();
  const titleNote = params.todo.title.slice(0, 200);

  if (params.todo.calendar_booking_id) {
    const { error } = await admin
      .from("beta_intro_bookings")
      .update({
        starts_at: startsAt,
        ends_at: endsAt,
        host_email: host,
        status: "confirmed",
        booking_kind: "ops_block",
        applicant_email: OPS_BLOCK_APPLICANT,
      })
      .eq("id", params.todo.calendar_booking_id);

    if (error) {
      console.error("[ops-todo-calendar] update booking", error.message);
      // Fall through to create if update failed (missing row).
    } else {
      // Stash title in prep notes for calendar detail.
      await admin.from("beta_booking_prep").upsert(
        {
          booking_id: params.todo.calendar_booking_id,
          host_email: host,
          checklist: [],
          host_notes: titleNote,
          member_context: {
            ops_todo_id: params.todo.id,
            title: params.todo.title,
            category: params.todo.category,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "booking_id" },
      );
      return (
        (await updateOpsTodo({
          id: params.todo.id,
          patch: { startsAt },
          updatedBy: host,
        })) ?? params.todo
      );
    }
  }

  // Avoid unique (host, starts_at) collisions by nudging +15m up to 4 times.
  let attemptStarts = startsAt;
  let bookingId: string | null = null;
  for (let i = 0; i < 5; i++) {
    const attemptEnds = new Date(
      new Date(attemptStarts).getTime() + BLOCK_DURATION_MS,
    ).toISOString();
    const { data, error } = await admin
      .from("beta_intro_bookings")
      .insert({
        host_email: host,
        starts_at: attemptStarts,
        ends_at: attemptEnds,
        applicant_email: OPS_BLOCK_APPLICANT,
        status: "confirmed",
        booking_kind: "ops_block",
        hold_expires_at: null,
      })
      .select("id")
      .maybeSingle();

    if (!error && data?.id) {
      bookingId = String(data.id);
      break;
    }
    if (error && /unique|duplicate|idx_beta_intro_bookings_active/i.test(error.message)) {
      attemptStarts = new Date(
        new Date(attemptStarts).getTime() + 15 * 60 * 1000,
      ).toISOString();
      continue;
    }
    if (error) {
      console.error("[ops-todo-calendar] insert booking", error.message);
      return params.todo;
    }
  }

  if (!bookingId) return params.todo;

  await admin.from("beta_booking_prep").upsert(
    {
      booking_id: bookingId,
      host_email: host,
      checklist: [],
      host_notes: titleNote,
      member_context: {
        ops_todo_id: params.todo.id,
        title: params.todo.title,
        category: params.todo.category,
      },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "booking_id" },
  );

  return (
    (await updateOpsTodo({
      id: params.todo.id,
      patch: {
        calendarBookingId: bookingId,
        startsAt: attemptStarts,
      },
      updatedBy: host,
    })) ?? params.todo
  );
}

export async function cancelOpsTodoCalendarBlock(
  calendarBookingId: string | null | undefined,
): Promise<void> {
  if (!calendarBookingId) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("beta_intro_bookings")
    .update({ status: "cancelled" })
    .eq("id", calendarBookingId)
    .eq("booking_kind", "ops_block");
}
