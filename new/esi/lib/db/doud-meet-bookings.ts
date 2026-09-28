import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type DoudMeetBooking = {
  id: string;
  name: string;
  email: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  status: "confirmed" | "cancelled";
  createdAt: string;
};

type Row = {
  id: string;
  name: string;
  email: string;
  starts_at: string;
  ends_at: string;
  time_zone: string;
  status: "confirmed" | "cancelled";
  created_at: string;
};

function mapRow(row: Row): DoudMeetBooking {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    timeZone: row.time_zone,
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function listTakenMeetStarts(fromIso: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_meet_bookings")
    .select("starts_at")
    .eq("status", "confirmed")
    .gte("starts_at", fromIso);
  if (error) {
    if (/doud_meet_bookings/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => String(row.starts_at));
}

export async function createDoudMeetBooking(input: {
  name: string;
  email: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
}): Promise<{ ok: true; id: string } | { ok: false; reason: "taken" | "unavailable" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "unavailable" };
  const { data, error } = await admin
    .from("doud_meet_bookings")
    .insert({
      name: input.name,
      email: input.email,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      time_zone: input.timeZone,
      status: "confirmed",
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, reason: "taken" };
    if (/doud_meet_bookings/i.test(error.message)) return { ok: false, reason: "unavailable" };
    throw new Error(error.message);
  }
  return { ok: true, id: String(data.id) };
}

export async function listRecentDoudMeetBookings(limit = 20): Promise<DoudMeetBooking[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_meet_bookings")
    .select("id, name, email, starts_at, ends_at, time_zone, status, created_at")
    .eq("status", "confirmed")
    .order("starts_at", { ascending: true })
    .limit(limit);
  if (error) {
    if (/doud_meet_bookings/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Row[]).map(mapRow);
}
